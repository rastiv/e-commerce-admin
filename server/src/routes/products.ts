import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import * as z from 'zod'
import { alias } from 'drizzle-orm/sqlite-core'
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { COLOR_IDS } from 'shopdesk-shared/colors'
import { MAX_IMAGE_BYTES } from 'shopdesk-shared/images'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import {
  brands,
  categories,
  categoryTranslations,
  productImages,
  productSubcategories,
  productTranslations,
  productVariants,
  products,
  uploads,
} from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { languageCode } from '../categories/fields'
import { createProductBody, updateProductBody } from '../products/fields'
import { isUniqueViolation } from '../lib/db-errors'
import {
  EXTENSIONS,
  MAX_UPLOADS_PER_DAY,
  UPLOAD_PREFIX,
  imageTypeOf,
  imageUrl,
} from '../lib/images'
import { contains, pageQuery } from '../lib/list'
import { toSearch } from '../lib/search'
import {
  applyTranslationChanges,
  defaultLanguage,
  languageErrors,
} from '../lib/translations'
import { readId, readJson, readQuery } from '../lib/validation'
import { isLowStock, stock } from '../products/stock'
import type { Context } from 'hono'
import type { SQL } from 'drizzle-orm'
import type { Color } from 'shopdesk-shared/colors'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { Translation } from '../lib/translations'
import type { AppEnv } from '../types'

type Db = ReturnType<typeof getDb>
type Named = { id: number; name: string }
type Variant = {
  id: number
  color: Color | null
  size: string | null
  sku: string
  stock: number
}
type Image = { key: string; color: Color | null }
type VariantInput = z.output<typeof createProductBody>['variants'][number]

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
// 400 for a rule that zod cannot check, such as a brand that does not exist
const invalidFields = (c: Context, fields: Array<string>) =>
  c.json({ error: 'invalid_request', fields }, 400)

// The translations in the language asked for, and in the default one, as
// in the categories routes
const asked = alias(productTranslations, 'asked')
const fallback = alias(productTranslations, 'fallback')
const categoryAsked = alias(categoryTranslations, 'category_asked')
const categoryFallback = alias(categoryTranslations, 'category_fallback')

const name = sql<string>`coalesce(${asked.name}, ${fallback.name})`
const search = sql<string>`coalesce(${asked.search}, ${fallback.search})`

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
const namesIn = (language: string | SQL) => ({
  asked: and(eq(asked.productId, products.id), eq(asked.language, language)),
  fallback: and(
    eq(fallback.productId, products.id),
    eq(fallback.language, defaultLanguage),
  ),
})

// The products with their names in a language, or in the default one when
// no language is asked for. Each column gets its own name, as D1 hands rows
// over by column name.
const selectProducts = (db: Db, lang: string | undefined) => {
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
const toApiProduct = (row: ProductListRow) => ({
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

const sortColumns = {
  id: products.id,
  // The name in lower case, so Cyrillic names sort as a person expects
  name: search,
  brand: sql`${brands.name} COLLATE NOCASE`,
  price: products.price,
  stock,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
}

// The language the names are shown, searched and sorted in
const langQuery = { lang: languageCode.optional() }

const queryId = z.coerce.number().int().positive().optional()
// In cents
const queryAmount = z.coerce.number().int().min(0).optional()
const queryFlag = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

const listQuery = z.object({
  ...pageQuery,
  ...langQuery,
  sort: z
    .enum(['id', 'name', 'brand', 'price', 'stock', 'createdAt', 'updatedAt'])
    .default('id'),
  // A main category or a subcategory
  categoryId: queryId,
  brandId: queryId,
  audience: z.enum(AUDIENCE_IDS).optional(),
  active: queryFlag,
  // Whether any color and size is in stock
  inStock: queryFlag,
  // Whether it is about to run out, or already has
  lowStock: queryFlag,
  // A color that the product comes in
  color: z.enum(COLOR_IDS).optional(),
  // Both ends are included
  minPrice: queryAmount,
  maxPrice: queryAmount,
})

const findProduct = (db: Db, id: number, lang?: string) =>
  selectProducts(db, lang).where(eq(products.id, id)).get()

const findTranslations = async (db: Db, id: number) => {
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
const productDetails = async (db: Db, id: number, lang?: string) => {
  const row = await findProduct(db, id, lang)
  if (!row) return undefined
  return {
    ...toApiProduct(row),
    translations: await findTranslations(db, id),
  }
}

// The fields that point to something that does not exist, or to a category
// of the wrong level
const referenceErrors = async (
  db: Db,
  {
    categoryId,
    subcategoryIds = [],
    brandId,
  }: { categoryId?: number; subcategoryIds?: Array<number>; brandId?: number },
) => {
  const errors: Array<string> = []

  const categoryIds = [
    ...(categoryId === undefined ? [] : [categoryId]),
    ...subcategoryIds,
  ]
  if (categoryIds.length > 0) {
    const rows = await db
      .select({ id: categories.id, parentId: categories.parentId })
      .from(categories)
      .where(inArray(categories.id, categoryIds))
      .all()
    const parents = new Map(rows.map((row) => [row.id, row.parentId]))
    if (categoryId !== undefined && parents.get(categoryId) !== null) {
      errors.push('categoryId')
    }
    // undefined for a category that does not exist, null for a main one
    if (subcategoryIds.some((id) => typeof parents.get(id) !== 'number')) {
      errors.push('subcategoryIds')
    }
  }

  if (brandId !== undefined) {
    const brand = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.id, brandId))
      .get()
    if (!brand) errors.push('brandId')
  }
  return errors
}

// The images whose file is neither an upload nor already the product's own
const imageErrors = async (
  db: Db,
  images: Array<Image>,
  productId?: number,
) => {
  if (images.length === 0) return []
  const keys = images.map(({ key }) => key)
  const uploaded = await db
    .select({ key: uploads.key })
    .from(uploads)
    .where(inArray(uploads.key, keys))
    .all()
  const own =
    productId === undefined
      ? []
      : await db
          .select({ key: productImages.key })
          .from(productImages)
          .where(eq(productImages.productId, productId))
          .all()
  const known = new Set([...uploaded, ...own].map(({ key }) => key))
  return keys.flatMap((key, index) =>
    known.has(key) ? [] : [`images.${index}.key`],
  )
}

const isSkuTaken = (error: unknown) =>
  isUniqueViolation(error, 'product_variants.sku')

// 409 with the fields whose SKU another product has. The database names only
// the index, and stops at the first one, so they are looked up.
const skuTaken = async (
  c: Context,
  db: Db,
  variants: Array<{ sku: string }>,
  productId?: number,
) => {
  const skus = JSON.stringify(variants.map(({ sku }) => sku))
  const rows = await db
    .select({ sku: productVariants.sku })
    .from(productVariants)
    .where(
      and(
        sql`${productVariants.sku} IN (SELECT value FROM json_each(${skus}))`,
        productId === undefined
          ? undefined
          : ne(productVariants.productId, productId),
      ),
    )
    .all()
  const taken = new Set(rows.map(({ sku }) => sku))
  const fields = variants.flatMap(({ sku }, index) =>
    taken.has(sku) ? [`variants.${index}.sku`] : [],
  )
  return c.json({ error: 'sku_taken', fields }, 409)
}

// The lists go to the database as one JSON text each, which json_each()
// turns into rows. A statement then binds the same few parameters however
// long the list is, as D1 allows only 100. An INSERT ... SELECT names the
// columns in the order of the schema, and its "WHERE true" keeps SQLite
// from reading ON CONFLICT as part of a join.

const insertTranslations = (
  db: Db,
  productId: number | SQL,
  translations: Record<string, Translation>,
) => {
  const rows = Object.entries(translations).map(([language, translation]) => ({
    language,
    ...translation,
    search: toSearch(translation.name),
  }))
  return db
    .insert(productTranslations)
    .select(
      sql`SELECT ${productId}, value ->> 'language', value ->> 'name', value ->> 'description', value ->> 'search' FROM json_each(${JSON.stringify(rows)}) WHERE true`,
    )
    .onConflictDoUpdate({
      target: [productTranslations.productId, productTranslations.language],
      set: {
        name: sql`excluded.name`,
        description: sql`excluded.description`,
        search: sql`excluded.search`,
      },
    })
}

const insertSubcategories = (
  db: Db,
  productId: number | SQL,
  ids: Array<number>,
) =>
  db
    .insert(productSubcategories)
    .select(
      sql`SELECT ${productId}, value FROM json_each(${JSON.stringify(ids)}) WHERE true`,
    )
    .onConflictDoNothing()

// Inserts the variants without an id, and updates the others where
// something differs
const saveVariants = (
  db: Db,
  productId: number | SQL,
  variants: Array<VariantInput>,
) => {
  const rows = variants.map((variant, position) => ({ ...variant, position }))
  return db
    .insert(productVariants)
    .select(
      sql`SELECT value ->> 'id', ${productId}, value ->> 'color', value ->> 'size', value ->> 'sku', CASE WHEN value ->> 'loadedStock' IS NULL THEN value ->> 'stock' ELSE max(0, value ->> 'stock' - value ->> 'loadedStock' + (SELECT variant.stock FROM product_variants AS variant WHERE variant.id = value ->> 'id')) END, value ->> 'position' FROM json_each(${JSON.stringify(rows)}) WHERE true`,
    )
    .onConflictDoUpdate({
      target: productVariants.id,
      set: {
        color: sql`excluded.color`,
        size: sql`excluded.size`,
        sku: sql`excluded.sku`,
        stock: sql`excluded.stock`,
        position: sql`excluded.position`,
      },
      setWhere: sql`${productVariants.color} IS NOT excluded.color OR ${productVariants.size} IS NOT excluded.size OR ${productVariants.sku} IS NOT excluded.sku OR ${productVariants.stock} IS NOT excluded.stock OR ${productVariants.position} IS NOT excluded.position`,
    })
}

const insertImages = (
  db: Db,
  productId: number | SQL,
  images: Array<Image>,
) => {
  const rows = images.map((image, position) => ({ ...image, position }))
  return db
    .insert(productImages)
    .select(
      sql`SELECT ${productId}, value ->> 'key', value ->> 'color', value ->> 'position' FROM json_each(${JSON.stringify(rows)}) WHERE true`,
    )
}

// An image of a color that the product does not come in, or no longer does,
// stays as one of the whole product
const clearUnknownImageColors = (db: Db, productId: number | SQL) =>
  db
    .update(productImages)
    .set({ color: null })
    .where(
      and(
        eq(productImages.productId, productId),
        isNotNull(productImages.color),
        sql`NOT EXISTS (SELECT 1 FROM product_variants AS variant WHERE variant.product_id = ${productImages.productId} AND variant.color = ${productImages.color})`,
      ),
    )

// SQLite checks a unique index row by row, so two variants that swap their
// colors, sizes or SKUs would clash halfway. The ones that change first get values
// that no real one can have, as a SKU has no "~".
const parkChangedVariants = (
  db: Db,
  productId: number,
  variants: Array<VariantInput>,
) =>
  db
    .update(productVariants)
    .set({
      size: sql`'~' || ${productVariants.id}`,
      sku: sql`'~' || ${productVariants.id}`,
    })
    .where(
      and(
        eq(productVariants.productId, productId),
        sql`EXISTS (SELECT 1 FROM json_each(${JSON.stringify(variants)}) AS sent WHERE sent.value ->> 'id' = ${productVariants.id} AND (sent.value ->> 'sku' IS NOT ${productVariants.sku} OR sent.value ->> 'color' IS NOT ${productVariants.color} OR sent.value ->> 'size' IS NOT ${productVariants.size}))`,
      ),
    )

// For the rows of a product that its new list leaves out
const notIn = (column: SQLiteColumn, values: Array<number>) =>
  sql`${column} NOT IN (SELECT value FROM json_each(${JSON.stringify(values)}))`

export const productsRoutes = new Hono<AppEnv>()

productsRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_PRODUCTS),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    const { page, limit, sort, order, q, lang, ...filters } = query.data

    const where = and(
      filters.categoryId === undefined
        ? undefined
        : or(
            eq(products.categoryId, filters.categoryId),
            sql`EXISTS (SELECT 1 FROM product_subcategories AS link WHERE link.product_id = ${products.id} AND link.category_id = ${filters.categoryId})`,
          ),
      filters.brandId === undefined
        ? undefined
        : eq(products.brandId, filters.brandId),
      filters.audience === undefined
        ? undefined
        : eq(products.audience, filters.audience),
      filters.active === undefined
        ? undefined
        : eq(products.isActive, filters.active),
      filters.inStock === undefined
        ? undefined
        : filters.inStock
          ? sql`${stock} > 0`
          : sql`${stock} = 0`,
      filters.lowStock === undefined
        ? undefined
        : filters.lowStock
          ? isLowStock
          : sql`NOT ${isLowStock}`,
      filters.color === undefined
        ? undefined
        : sql`EXISTS (SELECT 1 FROM product_variants AS variant WHERE variant.product_id = ${products.id} AND variant.color = ${filters.color})`,
      filters.minPrice === undefined
        ? undefined
        : gte(products.price, filters.minPrice),
      filters.maxPrice === undefined
        ? undefined
        : lte(products.price, filters.maxPrice),
      // The name, or the SKU of any variant
      q
        ? or(
            contains(search, toSearch(q)),
            sql`EXISTS (SELECT 1 FROM product_variants AS variant WHERE variant.product_id = ${products.id} AND ${contains(sql`variant.sku`, q)})`,
          )
        : undefined,
    )

    const direction = order === 'desc' ? desc : asc
    const db = getDb(c.env.DB)
    const joins = namesIn(lang ?? defaultLanguage)
    // One round trip for the page and the total
    const [rows, [totalRow]] = await db.batch([
      selectProducts(db, lang)
        .where(where)
        // The id last, so rows with equal values keep a stable order across
        // pages
        .orderBy(direction(sortColumns[sort]), direction(products.id))
        .limit(limit)
        .offset((page - 1) * limit),
      // The names, for a search
      db
        .select({ total: count() })
        .from(products)
        .leftJoin(asked, joins.asked)
        .leftJoin(fallback, joins.fallback)
        .where(where),
    ])

    return c.json({ data: rows.map(toApiProduct), total: totalRow.total })
  },
)

// Takes the bytes of one image as the body, stores them in R2, and answers
// with the key to send with a product. The file waits there until the
// nightly restore, whether a product uses it or not. Every role that adds
// products also edits them, so one permission covers both forms.
productsRoutes.post(
  '/images',
  requirePermission(PERMISSIONS.EDIT_PRODUCT),
  bodyLimit({
    maxSize: MAX_IMAGE_BYTES,
    onError: (c) => c.json({ error: 'payload_too_large' }, 413),
  }),
  async (c) => {
    const bytes = await c.req.arrayBuffer()
    // By its first bytes, not by what the request says it is
    const type = imageTypeOf(new Uint8Array(bytes))
    if (!type) return c.json({ error: 'unsupported_image' }, 415)

    const key = `${UPLOAD_PREFIX}${crypto.randomUUID()}.${EXTENSIONS[type]}`
    // Counts and inserts in one statement, so uploads at the same time
    // cannot pass the limit together. Before the file is stored, so a file
    // always has its row.
    const { meta } = await c.env.DB.prepare(
      "INSERT INTO uploads (key) SELECT ? WHERE (SELECT count(*) FROM uploads WHERE created_at >= date('now')) < ?",
    )
      .bind(key, MAX_UPLOADS_PER_DAY)
      .run()
    if (meta.changes === 0) return c.json({ error: 'upload_limit' }, 429)

    await c.env.UPLOADS.put(key, bytes, { httpMetadata: { contentType: type } })
    return c.json({ image: { key, url: imageUrl(key) } }, 201)
  },
)

productsRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_PRODUCTS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const query = readQuery(c, z.object(langQuery))
    if (query.response) return query.response

    const product = await productDetails(getDb(c.env.DB), id, query.data.lang)
    return product ? c.json({ product }) : notFound(c)
  },
)

productsRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_PRODUCT),
  async (c) => {
    const body = await readJson(c, createProductBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const { translations, variants, subcategoryIds, images, ...values } =
      body.data

    const errors = [
      ...(await languageErrors(db, translations)),
      ...(await referenceErrors(db, body.data)),
      ...(await imageErrors(db, images)),
      // A new product has no variants to change
      ...variants.flatMap((variant, index) =>
        variant.id === undefined ? [] : [`variants.${index}.id`],
      ),
    ]
    if (errors.length) return invalidFields(c, errors)

    // The product just inserted, which has the highest id, as
    // AUTOINCREMENT never goes back
    const newId = sql`(SELECT max(id) FROM products)`
    try {
      // One transaction
      const [[{ id }]] = await db.batch([
        db.insert(products).values(values).returning({ id: products.id }),
        insertTranslations(db, newId, translations),
        insertSubcategories(db, newId, subcategoryIds),
        saveVariants(db, newId, variants),
        insertImages(db, newId, images),
        clearUnknownImageColors(db, newId),
      ])
      return c.json({ product: await productDetails(db, id) }, 201)
    } catch (error) {
      if (isSkuTaken(error)) return skuTaken(c, db, variants)
      throw error
    }
  },
)

productsRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_PRODUCT),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateProductBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    const current = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, id))
      .get()
    if (!current) return notFound(c)
    const {
      translations: changes,
      variants,
      subcategoryIds,
      images,
      ...values
    } = body.data

    const errors = await referenceErrors(db, body.data)
    const { translations, changed, removed } = applyTranslationChanges(
      changes ? await findTranslations(db, id) : {},
      changes ?? {},
    )
    if (changes) errors.push(...(await languageErrors(db, translations)))
    if (images) errors.push(...(await imageErrors(db, images, id)))
    if (variants) {
      // Another product's variant cannot be taken over
      const rows = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.productId, id))
        .all()
      const own = new Set(rows.map((row) => row.id))
      variants.forEach((variant, index) => {
        if (variant.id !== undefined && !own.has(variant.id)) {
          errors.push(`variants.${index}.id`)
        }
      })
    }
    if (errors.length) return invalidFields(c, errors)

    try {
      // One transaction
      await db.batch([
        db
          .update(products)
          .set({ ...values, updatedAt: new Date().toISOString() })
          .where(eq(products.id, id)),
        ...(removed.length
          ? [
              db
                .delete(productTranslations)
                .where(
                  and(
                    eq(productTranslations.productId, id),
                    inArray(productTranslations.language, removed),
                  ),
                ),
            ]
          : []),
        ...(Object.keys(changed).length
          ? [insertTranslations(db, id, changed)]
          : []),
        ...(subcategoryIds
          ? [
              db
                .delete(productSubcategories)
                .where(
                  and(
                    eq(productSubcategories.productId, id),
                    notIn(productSubcategories.categoryId, subcategoryIds),
                  ),
                ),
              insertSubcategories(db, id, subcategoryIds),
            ]
          : []),
        ...(variants
          ? [
              db.delete(productVariants).where(
                and(
                  eq(productVariants.productId, id),
                  notIn(
                    productVariants.id,
                    variants.flatMap((variant) => variant.id ?? []),
                  ),
                ),
              ),
              parkChangedVariants(db, id, variants),
              saveVariants(db, id, variants),
            ]
          : []),
        ...(images
          ? [
              db.delete(productImages).where(eq(productImages.productId, id)),
              insertImages(db, id, images),
            ]
          : []),
        ...(images || variants ? [clearUnknownImageColors(db, id)] : []),
      ])
    } catch (error) {
      if (isSkuTaken(error)) return skuTaken(c, db, variants ?? [], id)
      throw error
    }

    return c.json({ product: await productDetails(db, id) })
  },
)

productsRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_PRODUCT),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)

    // Its translations, sizes, subcategories and images go with it (ON DELETE
    // CASCADE)
    const deleted = await getDb(c.env.DB)
      .delete(products)
      .where(eq(products.id, id))
      .returning({ id: products.id })
      .get()
    return deleted ? c.body(null, 204) : notFound(c)
  },
)
