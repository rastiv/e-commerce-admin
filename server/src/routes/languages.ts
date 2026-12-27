import { Hono } from 'hono'
import * as z from 'zod'
import { and, asc, count, desc, eq, sql } from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { isLanguageCode } from 'shopdesk-shared/languages'
import { getDb } from '../db'
import { categories, categoryTranslations, languages } from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { createLanguageBody, updateLanguageBody } from '../languages/fields'
import { isUniqueViolation } from '../lib/db-errors'
import { pageQuery } from '../lib/list'
import { readJson, readQuery } from '../lib/validation'
import type { Context } from 'hono'
import type { AppEnv } from '../types'

type Db = ReturnType<typeof getDb>

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const codeTaken = (c: Context) => c.json({ error: 'code_taken' }, 409)
// The default language can be neither deleted nor deactivated, and only an
// active language can become the default
const defaultLanguage = (c: Context) =>
  c.json({ error: 'default_language' }, 409)
// A language with translations cannot be deleted: deactivate it instead
const hasTranslations = (c: Context, total: number) =>
  c.json({ error: 'has_translations', count: total }, 409)
// Every item has the default language, so a language becomes the default
// only once everything is translated into it
const missingTranslations = (c: Context, total: number) =>
  c.json({ error: 'missing_translations', count: total }, 409)

// How many translations are in the language. Products will add theirs.
const translationCount = sql<number>`(SELECT count(*) FROM ${categoryTranslations} WHERE ${categoryTranslations.language} = ${languages.code})`

const selectFields = {
  code: languages.code,
  name: languages.name,
  isDefault: languages.isDefault,
  isActive: languages.isActive,
  position: languages.position,
  translationCount: translationCount.as('translation_count'),
  createdAt: languages.createdAt,
  updatedAt: languages.updatedAt,
}

const sortColumns = {
  position: languages.position,
  code: languages.code,
  name: languages.name,
  createdAt: languages.createdAt,
  updatedAt: languages.updatedAt,
}

// There are only a few languages, so the list has no search
const listQuery = z.object({
  page: pageQuery.page,
  limit: pageQuery.limit,
  order: pageQuery.order,
  sort: z
    .enum(['position', 'code', 'name', 'createdAt', 'updatedAt'])
    .default('position'),
  // Only the active or only the inactive languages, as the forms list the
  // active ones
  active: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
})

const findLanguage = (db: Db, code: string) =>
  db.select(selectFields).from(languages).where(eq(languages.code, code)).get()

// How many categories have no translation in the language
const countUntranslated = async (db: Db, code: string) => {
  const row = await db
    .select({ total: count() })
    .from(categories)
    .where(
      sql`NOT EXISTS (SELECT 1 FROM ${categoryTranslations} WHERE ${categoryTranslations.categoryId} = ${categories.id} AND ${categoryTranslations.language} = ${code})`,
    )
    .get()
  return row?.total ?? 0
}

// The code in the path, such as /languages/bg. Anything else is a language
// that does not exist.
const readCode = (c: Context) => {
  const code = c.req.param('code') ?? ''
  return isLanguageCode(code) ? code : null
}

export const languagesRoutes = new Hono<AppEnv>()

languagesRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_LANGUAGES),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    const { page, limit, sort, order, active } = query.data

    const where =
      active === undefined ? undefined : eq(languages.isActive, active)
    const direction = order === 'desc' ? desc : asc
    const db = getDb(c.env.DB)
    // One round trip for the page and the total
    const [rows, [totalRow]] = await db.batch([
      db
        .select(selectFields)
        .from(languages)
        .where(where)
        // The code last, so rows with equal values keep a stable order
        .orderBy(direction(sortColumns[sort]), direction(languages.code))
        .limit(limit)
        .offset((page - 1) * limit),
      db.select({ total: count() }).from(languages).where(where),
    ])

    return c.json({ data: rows, total: totalRow.total })
  },
)

languagesRoutes.get(
  '/:code',
  requirePermission(PERMISSIONS.VIEW_LANGUAGES),
  async (c) => {
    const code = readCode(c)
    if (!code) return notFound(c)

    const language = await findLanguage(getDb(c.env.DB), code)
    return language ? c.json({ language }) : notFound(c)
  },
)

languagesRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_LANGUAGE),
  async (c) => {
    const body = await readJson(c, createLanguageBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)

    // A new language is never the default: nothing is translated into it
    const position =
      body.data.position ??
      ((
        await db
          .select({ last: sql<number | null>`max(${languages.position})` })
          .from(languages)
          .get()
      )?.last ?? -1) + 1

    try {
      await db
        .insert(languages)
        .values({ ...body.data, position })
        .run()
    } catch (error) {
      if (isUniqueViolation(error, 'languages.code')) return codeTaken(c)
      throw error
    }
    return c.json({ language: await findLanguage(db, body.data.code) }, 201)
  },
)

languagesRoutes.patch(
  '/:code',
  requirePermission(PERMISSIONS.EDIT_LANGUAGE),
  async (c) => {
    const code = readCode(c)
    if (!code) return notFound(c)
    const body = await readJson(c, updateLanguageBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    const current = await findLanguage(db, code)
    if (!current) return notFound(c)

    const { isDefault, ...changes } = body.data
    const isActive = changes.isActive ?? current.isActive
    const becomesDefault = isDefault === true && !current.isDefault
    if ((current.isDefault || becomesDefault) && !isActive) {
      return defaultLanguage(c)
    }
    if (becomesDefault) {
      const untranslated = await countUntranslated(db, code)
      if (untranslated > 0) return missingTranslations(c, untranslated)
    }

    const updatedAt = new Date().toISOString()
    const update = db
      .update(languages)
      .set({
        ...changes,
        ...(becomesDefault ? { isDefault: true } : {}),
        updatedAt,
      })
      .where(eq(languages.code, code))
    if (becomesDefault) {
      // One transaction. The old default goes first, as the index allows
      // only one at a time.
      await db.batch([
        db
          .update(languages)
          .set({ isDefault: false, updatedAt })
          .where(eq(languages.isDefault, true)),
        update,
      ])
    } else {
      await update.run()
    }

    return c.json({ language: await findLanguage(db, code) })
  },
)

languagesRoutes.delete(
  '/:code',
  requirePermission(PERMISSIONS.DELETE_LANGUAGE),
  async (c) => {
    const code = readCode(c)
    if (!code) return notFound(c)

    const db = getDb(c.env.DB)
    const current = await findLanguage(db, code)
    if (!current) return notFound(c)
    if (current.isDefault) return defaultLanguage(c)
    if (current.translationCount > 0) {
      return hasTranslations(c, current.translationCount)
    }

    await db
      .delete(languages)
      .where(and(eq(languages.code, code), eq(languages.isDefault, false)))
      .run()
    return c.body(null, 204)
  },
)
