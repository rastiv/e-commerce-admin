import { and, eq, isNotNull, sql } from 'drizzle-orm'
import {
  productImages,
  productSubcategories,
  productTranslations,
  productVariants,
} from '../db/schema'
import {
  replacedSearchedTranslation,
  searchedTranslationsOf,
} from '../lib/translations'
import type * as z from 'zod'
import type { SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { Db } from '../db'
import type { Translation } from '../lib/translations'
import type { createProductBody } from './fields'
import type { Image } from './read'

type VariantInput = z.output<typeof createProductBody>['variants'][number]

// The lists go to the database as one JSON text each, which json_each()
// turns into rows. A statement then binds the same few parameters however
// long the list is, as D1 allows only 100. An INSERT ... SELECT names the
// columns in the order of the schema, and its "WHERE true" keeps SQLite
// from reading ON CONFLICT as part of a join.

// Adds the translations, or replaces those that are there
export const saveTranslations = (
  db: Db,
  productId: number | SQL,
  translations: Record<string, Translation>,
) =>
  db
    .insert(productTranslations)
    .select(searchedTranslationsOf(productId, translations))
    .onConflictDoUpdate({
      target: [productTranslations.productId, productTranslations.language],
      set: replacedSearchedTranslation,
    })

export const insertSubcategories = (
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
export const saveVariants = (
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

export const insertImages = (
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
export const clearUnknownImageColors = (db: Db, productId: number | SQL) =>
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
export const parkChangedVariants = (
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
export const notIn = (column: SQLiteColumn, values: Array<number>) =>
  sql`${column} NOT IN (SELECT value FROM json_each(${JSON.stringify(values)}))`
