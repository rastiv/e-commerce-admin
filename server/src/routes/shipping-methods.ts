import { Hono } from 'hono'
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import {
  languages,
  shippingMethodTranslations,
  shippingMethods,
} from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { applyTranslationChanges, languageErrors } from '../lib/translations'
import { readJson, readQuery } from '../lib/validation'
import {
  MAX_SHIPPING_METHODS,
  createShippingMethodBody,
  shippingListQuery,
  shippingOrderBody,
  updateShippingMethodBody,
} from '../shipping/fields'
import type { SQL } from 'drizzle-orm'
import type { Context } from 'hono'
import type { Translation } from '../lib/translations'
import type { AppEnv } from '../types'

type Db = ReturnType<typeof getDb>

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const invalidFields = (c: Context, fields: Array<string>) =>
  c.json({ error: 'invalid_request', fields }, 400)

const readId = (text: string) => (/^[1-9]\d{0,14}$/.test(text) ? +text : null)

// Every method in its order, or one. There are at most
// MAX_SHIPPING_METHODS, so each comes with all its translations, for the
// edit form. The name and description are in the language asked for, or else
// in the default one.
export const findMethods = async (db: Db, lang?: string, id?: number) => {
  const [methods, translations, [fallback]] = await db.batch([
    db
      .select()
      .from(shippingMethods)
      .where(id === undefined ? undefined : eq(shippingMethods.id, id))
      .orderBy(asc(shippingMethods.position), asc(shippingMethods.id)),
    db
      .select()
      .from(shippingMethodTranslations)
      .where(
        id === undefined
          ? undefined
          : eq(shippingMethodTranslations.methodId, id),
      ),
    db
      .select({ code: languages.code })
      .from(languages)
      .where(eq(languages.isDefault, true)),
  ])
  return methods.map((method) => {
    const own: Record<string, Translation | undefined> = Object.fromEntries(
      translations
        .filter(({ methodId }) => methodId === method.id)
        .map(({ language, name, description }) => [
          language,
          { name, description },
        ]),
    )
    const standard = own[fallback.code]
    const asked = own[lang ?? fallback.code]
    return {
      id: method.id,
      name: asked?.name ?? standard?.name ?? '',
      description: asked?.description ?? standard?.description ?? null,
      price: method.price,
      freeFrom: method.freeFrom,
      isActive: method.isActive,
      translations: own as Record<string, Translation>,
      createdAt: method.createdAt,
      updatedAt: method.updatedAt,
    }
  })
}

const findMethod = async (db: Db, id: number) =>
  (await findMethods(db, undefined, id)).at(0)

const translationRows = (
  methodId: number | SQL,
  translations: Record<string, Translation>,
) =>
  Object.entries(translations).map(([language, { name, description }]) => ({
    methodId,
    language,
    name,
    description,
  }))

export const shippingMethodsRoutes = new Hono<AppEnv>()

shippingMethodsRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_SETTINGS),
  async (c) => {
    const query = readQuery(c, shippingListQuery)
    if (query.response) return query.response
    const data = await findMethods(getDb(c.env.DB), query.data.lang)
    return c.json({ data, total: data.length })
  },
)

shippingMethodsRoutes.post(
  '/',
  requirePermission(PERMISSIONS.EDIT_SETTINGS),
  async (c) => {
    const body = await readJson(c, createShippingMethodBody)
    if (body.response) return body.response
    const { translations, ...values } = body.data

    const db = getDb(c.env.DB)
    const errors = await languageErrors(db, translations)
    if (errors.length) return invalidFields(c, errors)
    const [{ total }] = await db
      .select({ total: count() })
      .from(shippingMethods)
    if (total >= MAX_SHIPPING_METHODS) {
      return c.json({ error: 'method_limit' }, 409)
    }

    // One transaction. The translations point to the method just inserted,
    // which has the highest id, as AUTOINCREMENT never goes back.
    const [[{ id }]] = await db.batch([
      db
        .insert(shippingMethods)
        .values({
          ...values,
          // Last in the list
          position: sql`(SELECT coalesce(max(${shippingMethods.position}), -1) + 1 FROM ${shippingMethods})`,
        })
        .returning({ id: shippingMethods.id }),
      db
        .insert(shippingMethodTranslations)
        .values(
          translationRows(
            sql`(SELECT max(${shippingMethods.id}) FROM ${shippingMethods})`,
            translations,
          ),
        ),
    ])
    return c.json({ shippingMethod: await findMethod(db, id) }, 201)
  },
)

// The whole order at once, as the list is short. It answers 204.
shippingMethodsRoutes.put(
  '/order',
  requirePermission(PERMISSIONS.EDIT_SETTINGS),
  async (c) => {
    const body = await readJson(c, shippingOrderBody)
    if (body.response) return body.response
    const { ids } = body.data

    const db = getDb(c.env.DB)
    const rows = await db
      .select({ id: shippingMethods.id, position: shippingMethods.position })
      .from(shippingMethods)
    const current = new Map(rows.map(({ id, position }) => [id, position]))
    // Every method, each once, and no other
    if (ids.length !== current.size || ids.some((id) => !current.has(id))) {
      return invalidFields(c, ['ids'])
    }

    // Only the methods that move are written
    const moved = ids
      .map((id, position) => ({ id, position }))
      .filter(({ id, position }) => current.get(id) !== position)
    if (moved.length > 0) {
      const cases = sql.join(
        moved.map(({ id, position }) => sql`WHEN ${id} THEN ${position}`),
        sql` `,
      )
      await db
        .update(shippingMethods)
        .set({
          position: sql`CASE ${shippingMethods.id} ${cases} END`,
          updatedAt: new Date().toISOString(),
        })
        .where(
          inArray(
            shippingMethods.id,
            moved.map(({ id }) => id),
          ),
        )
    }
    return c.body(null, 204)
  },
)

shippingMethodsRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_SETTINGS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateShippingMethodBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    const current = await findMethod(db, id)
    if (!current) return notFound(c)
    const { translations: changes = {}, ...values } = body.data
    const { translations, changed, removed } = applyTranslationChanges(
      current.translations,
      changes,
    )
    const errors = await languageErrors(db, translations)
    if (errors.length) return invalidFields(c, errors)

    const rows = translationRows(id, changed)
    // One transaction
    await db.batch([
      db
        .update(shippingMethods)
        .set({ ...values, updatedAt: new Date().toISOString() })
        .where(eq(shippingMethods.id, id)),
      ...(removed.length
        ? [
            db
              .delete(shippingMethodTranslations)
              .where(
                and(
                  eq(shippingMethodTranslations.methodId, id),
                  inArray(shippingMethodTranslations.language, removed),
                ),
              ),
          ]
        : []),
      ...(rows.length
        ? [
            db
              .insert(shippingMethodTranslations)
              .values(rows)
              .onConflictDoUpdate({
                target: [
                  shippingMethodTranslations.methodId,
                  shippingMethodTranslations.language,
                ],
                set: {
                  name: sql`excluded.name`,
                  description: sql`excluded.description`,
                },
              }),
          ]
        : []),
    ])
    return c.json({ shippingMethod: await findMethod(db, id) })
  },
)

shippingMethodsRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_SETTINGS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    // Its translations go with it (ON DELETE CASCADE)
    const deleted = await getDb(c.env.DB)
      .delete(shippingMethods)
      .where(eq(shippingMethods.id, id))
      .returning({ id: shippingMethods.id })
    return deleted.length ? c.body(null, 204) : notFound(c)
  },
)
