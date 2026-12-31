import { and, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import { categories, categoryTranslations } from '../db/schema'
import { toSearch } from '../lib/search'
import {
  applyTranslationChanges,
  languageErrors,
  replacedSearchedTranslation,
  searchedTranslationsOf,
} from '../lib/translations'
import { countProductsInCategory } from '../products/count'
import { findCategory, findTranslations } from './read'
import type * as z from 'zod'
import type { SQL } from 'drizzle-orm'
import type { Db } from '../db'
import type { Translation } from '../lib/translations'
import type { createCategoryBody, updateCategoryBody } from './fields'
import type { CategoryRefusal } from './refusals'

// The parent a category may get: a main category other than itself
const isValidParent = async (db: Db, parentId: number, categoryId?: number) => {
  if (parentId === categoryId) return false
  const row = await db
    .select({ parentId: categories.parentId })
    .from(categories)
    .where(eq(categories.id, parentId))
    .get()
  return row !== undefined && row.parentId === null
}

// Whether another category under the same parent has one of the names in
// the same language, whatever the case
const isNameTaken = async (
  db: Db,
  parentId: number | null,
  translations: Record<string, Translation>,
  exceptId?: number,
) => {
  const names = Object.entries(translations).map(([language, translation]) =>
    and(
      eq(categoryTranslations.language, language),
      eq(categoryTranslations.search, toSearch(translation.name)),
    ),
  )
  if (names.length === 0) return false
  const row = await db
    .select({ id: categoryTranslations.categoryId })
    .from(categoryTranslations)
    .innerJoin(categories, eq(categories.id, categoryTranslations.categoryId))
    .where(
      and(
        parentId === null
          ? isNull(categories.parentId)
          : eq(categories.parentId, parentId),
        exceptId === undefined ? undefined : ne(categories.id, exceptId),
        or(...names),
      ),
    )
    .limit(1)
    .get()
  return row !== undefined
}

// The position after the last category of a level, for one that joins it
const nextPosition = (parentId: number | null) =>
  sql<number>`(SELECT coalesce(max(${categories.position}) + 1, 0) FROM ${categories} WHERE ${categories.parentId} IS ${parentId})`

// Adds the translations, or replaces those that are there
const saveTranslations = (
  db: Db,
  categoryId: number | SQL,
  translations: Record<string, Translation>,
) =>
  db
    .insert(categoryTranslations)
    .select(searchedTranslationsOf(categoryId, translations))
    .onConflictDoUpdate({
      target: [categoryTranslations.categoryId, categoryTranslations.language],
      set: replacedSearchedTranslation,
    })

// Gives the id of the new category, or why it cannot be added
export const createCategory = async (
  db: Db,
  { parentId, translations }: z.output<typeof createCategoryBody>,
): Promise<{ id: number; refusal?: never } | { refusal: CategoryRefusal }> => {
  const errors = await languageErrors(db, translations)
  if (parentId !== null && !(await isValidParent(db, parentId))) {
    errors.push('parentId')
  }
  if (errors.length) {
    return { refusal: { error: 'invalid_request', fields: errors } }
  }
  if (await isNameTaken(db, parentId, translations)) {
    return { refusal: { error: 'name_taken' } }
  }

  // One transaction. The translations point to the category just
  // inserted, which has the highest id, as AUTOINCREMENT never goes back.
  const [[{ id }]] = await db.batch([
    db
      .insert(categories)
      // Last in its level
      .values({ parentId, position: nextPosition(parentId) })
      .returning({ id: categories.id }),
    saveTranslations(
      db,
      sql`(SELECT max(${categories.id}) FROM ${categories})`,
      translations,
    ),
  ])
  return { id }
}

// Changes only what is sent. Gives why it cannot, or null once it is done.
export const editCategory = async (
  db: Db,
  id: number,
  body: z.output<typeof updateCategoryBody>,
): Promise<CategoryRefusal | null> => {
  const current = await findCategory(db, id)
  if (!current) return { error: 'not_found' }
  const changes = body.translations ?? {}

  // The translations after the change: null removes a language
  const { translations, changed, removed } = applyTranslationChanges(
    await findTranslations(db, id),
    changes,
  )

  const parentId =
    body.parentId === undefined ? current.parentId : body.parentId
  const errors = await languageErrors(db, translations)
  if (parentId !== null && !(await isValidParent(db, parentId, id))) {
    errors.push('parentId')
  }
  if (errors.length) return { error: 'invalid_request', fields: errors }
  // Its subcategories would become a third level
  if (parentId !== null && current.childCount > 0) {
    return { error: 'has_children' }
  }
  // A product has one main category and any number of subcategories, so a
  // category with products keeps its level
  if ((parentId === null) !== (current.parentId === null)) {
    const total = await countProductsInCategory(db, id)
    if (total > 0) return { error: 'has_products', count: total }
  }
  // A move or a new name can clash with the names under the parent
  if (await isNameTaken(db, parentId, translations, id)) {
    return { error: 'name_taken' }
  }

  // One transaction
  await db.batch([
    db
      .update(categories)
      .set({
        parentId,
        // A category that moves to another parent goes last there
        ...(parentId === current.parentId
          ? {}
          : { position: nextPosition(parentId) }),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(categories.id, id)),
    ...(removed.length
      ? [
          db
            .delete(categoryTranslations)
            .where(
              and(
                eq(categoryTranslations.categoryId, id),
                inArray(categoryTranslations.language, removed),
              ),
            ),
        ]
      : []),
    ...(Object.keys(changed).length ? [saveTranslations(db, id, changed)] : []),
  ])
  return null
}

export const deleteCategory = async (
  db: Db,
  id: number,
): Promise<CategoryRefusal | null> => {
  const current = await findCategory(db, id)
  if (!current) return { error: 'not_found' }
  if (current.childCount > 0) return { error: 'has_children' }
  const total = await countProductsInCategory(db, id)
  if (total > 0) return { error: 'has_products', count: total }

  // Its translations go with it (ON DELETE CASCADE)
  await db.delete(categories).where(eq(categories.id, id)).run()
  return null
}
