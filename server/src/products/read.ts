import { alias } from 'drizzle-orm/sqlite-core'
import { and, eq, sql } from 'drizzle-orm'
import {
  brands,
  categoryTranslations,
  productTranslations,
  products,
} from '../db/schema'
import { imageUrl } from '../lib/images'
import { defaultLanguage } from '../lib/translations'
import { stock } from './stock'
import type { SQL } from 'drizzle-orm'
import type { Color } from 'shopdesk-shared/colors'
import type { Db } from '../db'
import type { Translation } from '../lib/translations'

type Named = { id: number; name: string }
type Variant = {
  id: number
  color: Color | null
  size: string | null
  sku: string
  stock: number
}
export type Image = { key: string; color: Color | null }

// The translations in the language asked for, and in the default one, as
// in categories/read.ts
export const asked = alias(productTranslations, 'asked')
export const fallback = alias(productTranslations, 'fallback')
const categoryAsked = alias(categoryTranslations, 'category_asked')
const categoryFallback = alias(categoryTranslations, 'category_fallback')

const name = sql<string>`coalesce(${asked.name}, ${fallback.name})`
export const search = sql<string>`coalesce(${asked.search}, ${fallback.search})`

// The colors and sizes in their order, as a JSON array
const variantsJson = sql<string>`(SELECT json_group_array(json_object('id', id, 'color', color, 'size', size, 'sku', sku, 'stock', stock)) FROM (SELECT * FROM product_variants AS variant WHERE variant.product_id = ${products.id} ORDER BY variant.position, variant.id))`

// The images in their order, as a JSON array
const imagesJson = sql<string>`(SELECT json_group_array(json_object('key', key, 'color', color)) FROM (SELECT * FROM product_images AS image WHERE image.product_id = ${products.id} ORDER BY image.position))`

// The subcategories with their names in a language, as a JSON array, in
// the order of the category tree
const subcategoriesIn = (language: string | SQL) =>
  sql<string>`(SELECT json_group_array(json_object('id', id, 'name', name)) FROM (
    SELECT sub.id AS id, coalesce(sub_asked.name, sub_fallback.name) AS name
    FROM product_subcategories AS link
    JOIN categories AS sub ON sub.id = link.category_id
    JOIN categories AS main ON main.id = sub.parent_id
    LEFT JOIN category_translations AS sub_asked ON sub_asked.category_id = sub.id AND sub_asked.language = ${language}
    LEFT JOIN category_translations AS sub_fallback ON sub_fallback.category_id = sub.id AND sub_fallback.language = ${defaultLanguage}
    WHERE link.product_id = ${products.id}
    ORDER BY main.position, main.id, sub.position, sub.id
  ))`

// The active languages it has no translation in, in their order, as a JSON
// array
const missingLanguages = sql<string>`(SELECT json_group_array(code) FROM (SELECT missing.code FROM languages AS missing WHERE missing.is_active = 1 AND NOT EXISTS (SELECT 1 FROM product_translations AS present WHERE present.product_id = ${products.id} AND present.language = missing.code) ORDER BY missing.position, missing.code))`

// The joins that give a product its names in a language
export const namesIn = (language: string | SQL) => ({
  asked: and(eq(asked.productId, products.id), eq(asked.language, language)),
  fallback: and(
    eq(fallback.productId, products.id),
    eq(fallback.language, defaultLanguage),
  ),
})

// The products with their names in a language, or in the default one when
// no language is asked for. Each column gets its own name, as D1 hands rows
// over by column name.
export const selectProducts = (db: Db, lang: string | undefined) => {
  const language = lang ?? defaultLanguage
  const joins = namesIn(language)
  return db
    .select({
      id: products.id,
      name: name.as('name'),
      description: sql<
        string | null
      >`coalesce(${asked.description}, ${fallback.description})`.as(
        'description',
      ),
      categoryId: products.categoryId,
      categoryName:
        sql<string>`coalesce(${categoryAsked.name}, ${categoryFallback.name})`.as(
          'category_name',
        ),
      subcategories: subcategoriesIn(language).as('subcategories'),
      brandId: products.brandId,
      brandName: sql<string>`${brands.name}`.as('brand_name'),
      audience: products.audience,
      price: products.price,
      isActive: products.isActive,
      stock: stock.as('total_stock'),
      variants: variantsJson.as('variants'),
      images: imagesJson.as('images'),
      missingLanguages: missingLanguages.as('missing_languages'),
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .innerJoin(brands, eq(brands.id, products.brandId))
    .leftJoin(asked, joins.asked)
    .leftJoin(fallback, joins.fallback)
    .leftJoin(
      categoryAsked,
      and(
        eq(categoryAsked.categoryId, products.categoryId),
        eq(categoryAsked.language, language),
      ),
    )
    .leftJoin(
      categoryFallback,
      and(
        eq(categoryFallback.categoryId, products.categoryId),
        eq(categoryFallback.language, defaultLanguage),
      ),
    )
    .$dynamic()
}

type ProductListRow = NonNullable<Awaited<ReturnType<typeof findProduct>>>

// The fields the API sends, listed one by one, so a new column is not sent
// by accident
export const toApiProduct = (row: ProductListRow) => ({
  id: row.id,
  name: row.name,
  description: row.description,
  category: { id: row.categoryId, name: row.categoryName },
  subcategories: JSON.parse(row.subcategories) as Array<Named>,
  brand: { id: row.brandId, name: row.brandName },
  audience: row.audience,
  price: row.price,
  isActive: row.isActive,
  stock: row.stock,
  variants: JSON.parse(row.variants) as Array<Variant>,
  images: (JSON.parse(row.images) as Array<Image>).map((image) => ({
    ...image,
    url: imageUrl(image.key),
  })),
  missingLanguages: JSON.parse(row.missingLanguages) as Array<string>,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
})

const findProduct = (db: Db, id: number, lang?: string) =>
  selectProducts(db, lang).where(eq(products.id, id)).get()

export const findTranslations = async (db: Db, id: number) => {
  const rows = await db
    .select({
      language: productTranslations.language,
      name: productTranslations.name,
      description: productTranslations.description,
    })
    .from(productTranslations)
    .where(eq(productTranslations.productId, id))
    .all()
  return Object.fromEntries(
    rows.map(({ language, ...translation }) => [language, translation]),
  ) as Record<string, Translation>
}

// A product with all its translations, as the routes that
// show or change one send it
export const productDetails = async (db: Db, id: number, lang?: string) => {
  const row = await findProduct(db, id, lang)
  if (!row) return undefined
  return {
    ...toApiProduct(row),
    translations: await findTranslations(db, id),
  }
}
