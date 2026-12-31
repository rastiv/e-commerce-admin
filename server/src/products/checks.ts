import { and, eq, inArray, ne, sql } from 'drizzle-orm'
import {
  brands,
  categories,
  productImages,
  productVariants,
  uploads,
} from '../db/schema'
import type { Db } from '../db'
import type { Image } from './read'

// The rules that zod cannot check, as they need the database. Each gives the
// fields that break one.

// The fields that point to something that does not exist, or to a category
// of the wrong level
export const referenceErrors = async (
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
export const imageErrors = async (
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

// The variants whose id is not one of the product's own, such as another
// product's
export const variantErrors = async (
  db: Db,
  variants: Array<{ id?: number }>,
  productId: number,
) => {
  const rows = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.productId, productId))
    .all()
  const own = new Set(rows.map((row) => row.id))
  return variants.flatMap(({ id }, index) =>
    id === undefined || own.has(id) ? [] : [`variants.${index}.id`],
  )
}

// The variants whose SKU another product has. The database names only the
// index, and stops at the first one, so they are looked up.
export const takenSkus = async (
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
  return variants.flatMap(({ sku }, index) =>
    taken.has(sku) ? [`variants.${index}.sku`] : [],
  )
}
