import { Hono } from 'hono'
import * as z from 'zod'
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { isLanguageCode } from 'shopdesk-shared/languages'
import { getDb } from '../db'
import {
  categories,
  categoryTranslations,
  languages,
  productTranslations,
  products,
  shippingMethodTranslations,
  shippingMethods,
} from '../db/schema'
import { requirePermission } from '../auth/middleware'
import {
  createLanguageBody,
  languageOrderBody,
  updateLanguageBody,
} from '../languages/fields'
import { isUniqueViolation } from '../lib/db-errors'
import { pageQuery } from '../lib/list'
import { readJson, readQuery } from '../lib/validation'
import type { Context } from 'hono'
import type { AppEnv } from '../types'

type Db = ReturnType<typeof getDb>

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
// 400 for a rule that zod cannot check
const invalidFields = (c: Context, fields: Array<string>) =>
  c.json({ error: 'invalid_request', fields }, 400)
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

// How many translations are in the language, of categories, products and
// shipping methods
const translationCount = sql<number>`((SELECT count(*) FROM ${categoryTranslations} WHERE ${categoryTranslations.language} = ${languages.code}) + (SELECT count(*) FROM ${productTranslations} WHERE ${productTranslations.language} = ${languages.code}) + (SELECT count(*) FROM ${shippingMethodTranslations} WHERE ${shippingMethodTranslations.language} = ${languages.code}))`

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

// How many categories, products and shipping methods have no translation in
// the language
const countUntranslated = async (db: Db, code: string) => {
  const [[inCategories], [inProducts], [inShipping]] = await db.batch([
    db
      .select({ total: count() })
      .from(categories)
      .where(
        sql`NOT EXISTS (SELECT 1 FROM ${categoryTranslations} WHERE ${categoryTranslations.categoryId} = ${categories.id} AND ${categoryTranslations.language} = ${code})`,
      ),
    db
      .select({ total: count() })
      .from(products)
      .where(
        sql`NOT EXISTS (SELECT 1 FROM ${productTranslations} WHERE ${productTranslations.productId} = ${products.id} AND ${productTranslations.language} = ${code})`,
      ),
    db
      .select({ total: count() })
      .from(shippingMethods)
      .where(
        sql`NOT EXISTS (SELECT 1 FROM ${shippingMethodTranslations} WHERE ${shippingMethodTranslations.methodId} = ${shippingMethods.id} AND ${shippingMethodTranslations.language} = ${code})`,
      ),
  ])
  return inCategories.total + inProducts.total + inShipping.total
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

// The order of the languages in the forms, set at once, as dragging one
// moves the others. It answers with every language in the new order.
languagesRoutes.put(
  '/order',
  requirePermission(PERMISSIONS.EDIT_LANGUAGE),
  async (c) => {
    const body = await readJson(c, languageOrderBody)
    if (body.response) return body.response
    const { codes } = body.data

    const db = getDb(c.env.DB)
    const current = new Map(
      (
        await db
          .select({ code: languages.code, position: languages.position })
          .from(languages)
          .all()
      ).map((row) => [row.code, row.position]),
    )
    // Every language, each once, and no other
    if (
      codes.length !== current.size ||
      codes.some((code) => !current.has(code))
    ) {
      return invalidFields(c, ['codes'])
    }

    // Only the languages that move are written
    const moved = codes
      .map((code, position) => ({ code, position }))
      .filter(({ code, position }) => current.get(code) !== position)
    if (moved.length > 0) {
      // One statement. The positions are whole numbers the server made, so
      // they go in as they are, and only the codes are bound, which keeps
      // 45 languages under D1's 100 bound parameters.
      const position = sql.join(
        moved.map(
          (language) =>
            sql`WHEN ${language.code} THEN ${sql.raw(String(language.position))}`,
        ),
        sql` `,
      )
      await db
        .update(languages)
        .set({
          position: sql`CASE ${languages.code} ${position} END`,
          updatedAt: new Date().toISOString(),
        })
        .where(
          inArray(
            languages.code,
            moved.map((language) => language.code),
          ),
        )
        .run()
    }

    const rows = await db
      .select(selectFields)
      .from(languages)
      .orderBy(asc(languages.position), asc(languages.code))
      .all()
    return c.json({ data: rows, total: rows.length })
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
