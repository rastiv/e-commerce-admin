import { alias } from 'drizzle-orm/sqlite-core'
import { and, eq, sql } from 'drizzle-orm'
import { categories, categoryTranslations } from '../db/schema'
import { defaultLanguage } from '../lib/translations'
import type { SQL } from 'drizzle-orm'
import type { Db } from '../db'
import type { Translation } from '../lib/translations'

// The translations in the language asked for, and in the default one. A
// list shows each value in the language asked for, or else in the default
// language, which every category has. The parent's name works the same way.
export const asked = alias(categoryTranslations, 'asked')
export const fallback = alias(categoryTranslations, 'fallback')
const parentAsked = alias(categoryTranslations, 'parent_asked')
const parentFallback = alias(categoryTranslations, 'parent_fallback')

const name = sql<string>`coalesce(${asked.name}, ${fallback.name})`
export const search = sql<string>`coalesce(${asked.search}, ${fallback.search})`

// Each column gets its own name: D1 hands rows over by column name, so two
// columns called "name" would overwrite each other
const selectFields = {
  id: categories.id,
  parentId: categories.parentId,
  position: categories.position,
  name: name.as('name'),
  description: sql<
    string | null
  >`coalesce(${asked.description}, ${fallback.description})`.as('description'),
  parentName: sql<
    string | null
  >`coalesce(${parentAsked.name}, ${parentFallback.name})`.as('parent_name'),
  // How many subcategories it has
  childCount:
    sql<number>`(SELECT count(*) FROM categories AS child WHERE child.parent_id = ${categories.id})`.as(
      'child_count',
    ),
  // The active languages it has no translation in, in their order, as a
  // JSON array. The badge in the list needs no languages list, which only
  // some roles may read.
  missingLanguages:
    sql<string>`(SELECT json_group_array(code) FROM (SELECT missing.code FROM languages AS missing WHERE missing.is_active = 1 AND NOT EXISTS (SELECT 1 FROM category_translations AS present WHERE present.category_id = ${categories.id} AND present.language = missing.code) ORDER BY missing.position, missing.code))`.as(
      'missing_languages',
    ),
  createdAt: categories.createdAt,
  updatedAt: categories.updatedAt,
}

// The joins that give a category its names in a language
export const namesIn = (language: string | SQL) => ({
  asked: and(eq(asked.categoryId, categories.id), eq(asked.language, language)),
  fallback: and(
    eq(fallback.categoryId, categories.id),
    eq(fallback.language, defaultLanguage),
  ),
})

// The categories with their names in a language, or in the default one
// when no language is asked for
export const selectCategories = (db: Db, lang: string | undefined) => {
  const language = lang ?? defaultLanguage
  const joins = namesIn(language)
  return db
    .select(selectFields)
    .from(categories)
    .leftJoin(asked, joins.asked)
    .leftJoin(fallback, joins.fallback)
    .leftJoin(
      parentAsked,
      and(
        eq(parentAsked.categoryId, categories.parentId),
        eq(parentAsked.language, language),
      ),
    )
    .leftJoin(
      parentFallback,
      and(
        eq(parentFallback.categoryId, categories.parentId),
        eq(parentFallback.language, defaultLanguage),
      ),
    )
    .$dynamic()
}

type CategoryListRow = {
  id: number
  parentId: number | null
  position: number
  name: string
  description: string | null
  parentName: string | null
  childCount: number
  missingLanguages: string
  createdAt: string
  updatedAt: string
}

// The fields the API sends, listed one by one, so a new column, such as
// the search column, is not sent by accident
export const toApiCategory = (row: CategoryListRow) => ({
  id: row.id,
  parentId: row.parentId,
  position: row.position,
  name: row.name,
  description: row.description,
  parent:
    row.parentId !== null && row.parentName !== null
      ? { id: row.parentId, name: row.parentName }
      : null,
  childCount: row.childCount,
  missingLanguages: JSON.parse(row.missingLanguages) as Array<string>,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
})

export const findCategory = (db: Db, id: number, lang?: string) =>
  selectCategories(db, lang).where(eq(categories.id, id)).get()

// All of a category's translations, by language, for the edit form
export const findTranslations = async (db: Db, id: number) => {
  const rows = await db
    .select({
      language: categoryTranslations.language,
      name: categoryTranslations.name,
      description: categoryTranslations.description,
    })
    .from(categoryTranslations)
    .where(eq(categoryTranslations.categoryId, id))
    .all()
  return Object.fromEntries(
    rows.map(({ language, ...translation }) => [language, translation]),
  ) as Record<string, Translation>
}

// A category with all its translations, as the routes that show or change
// one send it
export const categoryWithTranslations = async (
  db: Db,
  id: number,
  lang?: string,
) => {
  const row = await findCategory(db, id, lang)
  return row
    ? { ...toApiCategory(row), translations: await findTranslations(db, id) }
    : undefined
}
