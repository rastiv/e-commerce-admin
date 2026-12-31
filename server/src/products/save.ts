import { and, eq, inArray, sql } from 'drizzle-orm'
import {
  productImages,
  productSubcategories,
  productTranslations,
  productVariants,
  products,
} from '../db/schema'
import { isUniqueViolation } from '../lib/db-errors'
import { applyTranslationChanges, languageErrors } from '../lib/translations'
import {
  imageErrors,
  referenceErrors,
  takenSkus,
  variantErrors,
} from './checks'
import { findTranslations } from './read'
import {
  clearUnknownImageColors,
  insertImages,
  insertSubcategories,
  notIn,
  parkChangedVariants,
  saveTranslations,
  saveVariants,
} from './write'
import type * as z from 'zod'
import type { Db } from '../db'
import type { createProductBody, updateProductBody } from './fields'

// Why a product cannot be saved or deleted. The route turns it into a response.
type ProductRefusal =
  | { error: 'not_found' }
  // With the variants whose SKU is taken
  | { error: 'invalid_request' | 'sku_taken'; fields: Array<string> }

const isSkuTaken = (error: unknown) =>
  isUniqueViolation(error, 'product_variants.sku')

// Gives the id of the new product, or why it cannot be added
export const createProduct = async (
  db: Db,
  body: z.output<typeof createProductBody>,
): Promise<{ id: number; refusal?: never } | { refusal: ProductRefusal }> => {
  const { translations, variants, subcategoryIds, images, ...values } = body

  const errors = [
    ...(await languageErrors(db, translations)),
    ...(await referenceErrors(db, body)),
    ...(await imageErrors(db, images)),
    // A new product has no variants to change
    ...variants.flatMap((variant, index) =>
      variant.id === undefined ? [] : [`variants.${index}.id`],
    ),
  ]
  if (errors.length) {
    return { refusal: { error: 'invalid_request', fields: errors } }
  }

  // The product just inserted, which has the highest id, as
  // AUTOINCREMENT never goes back
  const newId = sql`(SELECT max(id) FROM products)`
  try {
    // One transaction
    const [[{ id }]] = await db.batch([
      db.insert(products).values(values).returning({ id: products.id }),
      saveTranslations(db, newId, translations),
      insertSubcategories(db, newId, subcategoryIds),
      saveVariants(db, newId, variants),
      insertImages(db, newId, images),
      clearUnknownImageColors(db, newId),
    ])
    return { id }
  } catch (error) {
    if (!isSkuTaken(error)) throw error
    const fields = await takenSkus(db, variants)
    return { refusal: { error: 'sku_taken', fields } }
  }
}

// Changes only what is sent. Gives why it cannot, or null once it is done.
export const editProduct = async (
  db: Db,
  id: number,
  body: z.output<typeof updateProductBody>,
): Promise<ProductRefusal | null> => {
  const current = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, id))
    .get()
  if (!current) return { error: 'not_found' }
  const {
    translations: changes,
    variants,
    subcategoryIds,
    images,
    ...values
  } = body

  const errors = await referenceErrors(db, body)
  const { translations, changed, removed } = applyTranslationChanges(
    changes ? await findTranslations(db, id) : {},
    changes ?? {},
  )
  if (changes) errors.push(...(await languageErrors(db, translations)))
  if (images) errors.push(...(await imageErrors(db, images, id)))
  if (variants) errors.push(...(await variantErrors(db, variants, id)))
  if (errors.length) return { error: 'invalid_request', fields: errors }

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
        ? [saveTranslations(db, id, changed)]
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
    return null
  } catch (error) {
    if (!isSkuTaken(error)) throw error
    return {
      error: 'sku_taken',
      fields: await takenSkus(db, variants ?? [], id),
    }
  }
}

export const deleteProduct = async (
  db: Db,
  id: number,
): Promise<ProductRefusal | null> => {
  // Its translations, sizes, subcategories and images go with it (ON DELETE
  // CASCADE)
  const deleted = await db
    .delete(products)
    .where(eq(products.id, id))
    .returning({ id: products.id })
    .get()
  return deleted ? null : { error: 'not_found' }
}
