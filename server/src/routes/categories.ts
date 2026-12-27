import { Hono } from 'hono'
import * as z from 'zod'
import { alias } from 'drizzle-orm/sqlite-core'
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { categories, categoryTranslations, languages } from '../db/schema'
import { requirePermission } from '../auth/middleware'
import {
  categoryMoveBody,
  createCategoryBody,
  languageCode,
  updateCategoryBody,
} from '../categories/fields'
import { contains, pageQuery } from '../lib/list'
import { toSearch } from '../lib/search'
import { readId, readJson, readQuery } from '../lib/validation'
import type { Context } from 'hono'
import type { SQL } from 'drizzle-orm'
import type { AppEnv } from '../types'

type Db = ReturnType<typeof getDb>
type Translation = { name: string; description: string | null }

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const nameTaken = (c: Context) => c.json({ error: 'name_taken' }, 409)
// A category with subcategories can be neither deleted nor moved under
// another one, which would make a third level
const hasChildren = (c: Context) => c.json({ error: 'has_children' }, 409)
// 400 for a rule that zod cannot check, such as a parent that does not
// exist or a missing default language
const invalidFields = (c: Context, fields: Array<string>) =>
  c.json({ error: 'invalid_request', fields }, 400)

// The translations in the language asked for, and in the default one. A
// list shows each value in the language asked for, or else in the default
// language, which every category has. The parent's name works the same way.
const asked = alias(categoryTranslations, 'asked')
const fallback = alias(categoryTranslations, 'fallback')
const parentAsked = alias(categoryTranslations, 'parent_asked')
const parentFallback = alias(categoryTranslations, 'parent_fallback')

const defaultLanguage = sql`(SELECT ${languages.code} FROM ${languages} WHERE ${languages.isDefault} = 1)`

const name = sql<string>`coalesce(${asked.name}, ${fallback.name})`
const search = sql<string>`coalesce(${asked.search}, ${fallback.search})`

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
const namesIn = (language: string | SQL) => ({
  asked: and(eq(asked.categoryId, categories.id), eq(asked.language, language)),
  fallback: and(
    eq(fallback.categoryId, categories.id),
    eq(fallback.language, defaultLanguage),
  ),
})

// The categories with their names in a language, or in the default one
// when no language is asked for
const selectCategories = (db: Db, lang: string | undefined) => {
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
const toApiCategory = (row: CategoryListRow) => ({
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

const sortColumns = {
  id: categories.id,
  // The order of each level, which the tree shows
  position: categories.position,
  // The name in lower case, so "бягане" and "Обувки" sort as a person
  // expects
  name: search,
  createdAt: categories.createdAt,
  updatedAt: categories.updatedAt,
}

// The language the names are shown, searched and sorted in. Without one,
// the default language. One with no translations shows the default too.
const langQuery = { lang: languageCode.optional() }

const listQuery = z.object({
  ...pageQuery,
  ...langQuery,
  sort: z
    .enum(['id', 'position', 'name', 'createdAt', 'updatedAt'])
    .default('id'),
  // 'none' lists the main categories, an id the subcategories of one
  parentId: z
    .union([z.literal('none'), z.coerce.number().int().positive()])
    .optional(),
})

const findCategory = (db: Db, id: number, lang?: string) =>
  selectCategories(db, lang).where(eq(categories.id, id)).get()

// All of a category's translations, by language, for the edit form
const findTranslations = async (db: Db, id: number) => {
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
const categoryWithTranslations = async (db: Db, id: number, lang?: string) => {
  const row = await findCategory(db, id, lang)
  return row
    ? { ...toApiCategory(row), translations: await findTranslations(db, id) }
    : undefined
}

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

// The fields that break a language rule: a language that does not exist,
// or no translation in the default language
const languageErrors = async (
  db: Db,
  translations: Record<string, unknown>,
) => {
  const rows = await db
    .select({ code: languages.code, isDefault: languages.isDefault })
    .from(languages)
    .all()
  const known = new Set(rows.map((row) => row.code))
  const errors = Object.keys(translations)
    .filter((code) => !known.has(code))
    .map((code) => `translations.${code}`)
  const defaultCode = rows.find((row) => row.isDefault)?.code
  if (defaultCode && !translations[defaultCode]) {
    errors.push(`translations.${defaultCode}.name`)
  }
  return errors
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

const translationRows = (
  categoryId: number | SQL,
  translations: Record<string, Translation>,
) =>
  Object.entries(translations).map(([language, translation]) => ({
    categoryId,
    language,
    name: translation.name,
    description: translation.description,
    search: toSearch(translation.name),
  }))

export const categoriesRoutes = new Hono<AppEnv>()

categoriesRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_CATEGORIES),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    const { page, limit, sort, order, q, lang, parentId } = query.data

    const where = and(
      parentId === 'none'
        ? isNull(categories.parentId)
        : parentId !== undefined
          ? eq(categories.parentId, parentId)
          : undefined,
      // The search column holds the name in lower case
      q ? contains(search, toSearch(q)) : undefined,
    )

    const direction = order === 'desc' ? desc : asc
    const db = getDb(c.env.DB)
    const joins = namesIn(lang ?? defaultLanguage)
    // One round trip for the page and the total
    const [rows, [totalRow]] = await db.batch([
      selectCategories(db, lang)
        .where(where)
        // The id last, so rows with equal values keep a stable order across
        // pages
        .orderBy(direction(sortColumns[sort]), direction(categories.id))
        .limit(limit)
        .offset((page - 1) * limit),
      // The names, for a search
      db
        .select({ total: count() })
        .from(categories)
        .leftJoin(asked, joins.asked)
        .leftJoin(fallback, joins.fallback)
        .where(where),
    ])

    return c.json({ data: rows.map(toApiCategory), total: totalRow.total })
  },
)

// One category, with its names in the language asked for, as in a list,
// and all its translations, for the edit form
categoriesRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_CATEGORIES),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const query = readQuery(c, z.object(langQuery))
    if (query.response) return query.response

    const category = await categoryWithTranslations(
      getDb(c.env.DB),
      id,
      query.data.lang,
    )
    return category ? c.json({ category }) : notFound(c)
  },
)

categoriesRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_CATEGORY),
  async (c) => {
    const body = await readJson(c, createCategoryBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const { parentId, translations } = body.data

    const errors = await languageErrors(db, translations)
    if (parentId !== null && !(await isValidParent(db, parentId))) {
      errors.push('parentId')
    }
    if (errors.length) return invalidFields(c, errors)
    if (await isNameTaken(db, parentId, translations)) return nameTaken(c)

    // One transaction. The translations point to the category just
    // inserted, which has the highest id, as AUTOINCREMENT never goes back.
    const [[{ id }]] = await db.batch([
      db
        .insert(categories)
        // Last in its level
        .values({ parentId, position: nextPosition(parentId) })
        .returning({ id: categories.id }),
      db
        .insert(categoryTranslations)
        .values(
          translationRows(
            sql`(SELECT max(${categories.id}) FROM ${categories})`,
            translations,
          ),
        ),
    ])

    return c.json({ category: await categoryWithTranslations(db, id) }, 201)
  },
)

// Moves a category just before or just after another of its level. Only
// the categories between its old and its new place shift, by one, in the
// same statement, so a long level costs few writes.
categoriesRoutes.post(
  '/:id/move',
  requirePermission(PERMISSIONS.EDIT_CATEGORY),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, categoryMoveBody)
    if (body.response) return body.response
    const isBefore = 'beforeId' in body.data
    const targetId =
      'beforeId' in body.data ? body.data.beforeId : body.data.afterId
    const field = isBefore ? 'beforeId' : 'afterId'

    const db = getDb(c.env.DB)
    const place = {
      parentId: categories.parentId,
      position: categories.position,
    }
    const [current, target] = await Promise.all([
      db.select(place).from(categories).where(eq(categories.id, id)).get(),
      db
        .select(place)
        .from(categories)
        .where(eq(categories.id, targetId))
        .get(),
    ])
    if (!current) return notFound(c)
    // The neighbour must be another category of the same level
    if (!target || targetId === id || target.parentId !== current.parentId) {
      return invalidFields(c, [field])
    }

    const from = current.position
    const to = target.position
    // Up: the categories from the new place to the old one shift down by
    // one. Down: those after the old place up to the new one shift up.
    const movingUp = from > to
    const newPosition = movingUp
      ? isBefore
        ? to
        : to + 1
      : isBefore
        ? to - 1
        : to
    const between = movingUp
      ? and(
          isBefore
            ? sql`${categories.position} >= ${to}`
            : sql`${categories.position} > ${to}`,
          sql`${categories.position} < ${from}`,
        )
      : and(
          sql`${categories.position} > ${from}`,
          isBefore
            ? sql`${categories.position} < ${to}`
            : sql`${categories.position} <= ${to}`,
        )

    if (newPosition !== from) {
      await db
        .update(categories)
        .set({
          position: sql`CASE WHEN ${categories.id} = ${id} THEN ${newPosition} ELSE ${categories.position} ${sql.raw(movingUp ? '+' : '-')} 1 END`,
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            current.parentId === null
              ? isNull(categories.parentId)
              : eq(categories.parentId, current.parentId),
            or(eq(categories.id, id), between),
          ),
        )
        .run()
    }

    return c.body(null, 204)
  },
)

categoriesRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_CATEGORY),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateCategoryBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    const current = await findCategory(db, id)
    if (!current) return notFound(c)
    const changes = body.data.translations ?? {}

    // The translations after the change: null removes a language
    const translations = await findTranslations(db, id)
    const changed: Record<string, Translation> = {}
    const removed: Array<string> = []
    for (const [language, translation] of Object.entries(changes)) {
      if (translation) {
        translations[language] = translation
        changed[language] = translation
      } else {
        delete translations[language]
        removed.push(language)
      }
    }

    const parentId =
      body.data.parentId === undefined ? current.parentId : body.data.parentId
    const errors = await languageErrors(db, translations)
    if (parentId !== null && !(await isValidParent(db, parentId, id))) {
      errors.push('parentId')
    }
    if (errors.length) return invalidFields(c, errors)
    // Its subcategories would become a third level
    if (parentId !== null && current.childCount > 0) return hasChildren(c)
    // A move or a new name can clash with the names under the parent
    if (await isNameTaken(db, parentId, translations, id)) return nameTaken(c)

    const rows = translationRows(id, changed)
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
      ...(rows.length
        ? [
            db
              .insert(categoryTranslations)
              .values(rows)
              .onConflictDoUpdate({
                target: [
                  categoryTranslations.categoryId,
                  categoryTranslations.language,
                ],
                set: {
                  name: sql`excluded.name`,
                  description: sql`excluded.description`,
                  search: sql`excluded.search`,
                },
              }),
          ]
        : []),
    ])

    return c.json({ category: await categoryWithTranslations(db, id) })
  },
)

categoriesRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_CATEGORY),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)

    const db = getDb(c.env.DB)
    const current = await findCategory(db, id)
    if (!current) return notFound(c)
    if (current.childCount > 0) return hasChildren(c)

    // Its translations go with it (ON DELETE CASCADE)
    await db.delete(categories).where(eq(categories.id, id)).run()
    return c.body(null, 204)
  },
)
