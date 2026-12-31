import { Hono } from 'hono'
import { and, asc, count, desc, eq, or, sql } from 'drizzle-orm'
import { discountStatus } from 'shopdesk-shared/discounts'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { SETTINGS_ID, discounts, orders } from '../db/schema'
import { requirePermission } from '../auth/middleware'
import {
  createDiscountBody,
  discountListQuery,
  updateDiscountBody,
  wrongDiscountFields,
} from '../discounts/fields'
import { isCheckViolation, isUniqueViolation } from '../lib/db-errors'
import { contains } from '../lib/list'
import { readId, readJson, readQuery } from '../lib/validation'
import type { Context } from 'hono'
import type { DiscountRow } from '../db/schema'
import type { AppEnv } from '../types'

type Db = ReturnType<typeof getDb>

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const invalidFields = (c: Context, fields: Array<string>) =>
  c.json({ error: 'invalid_request', fields }, 400)

const codeTaken = (c: Context) => c.json({ error: 'code_taken' }, 409)
const isCodeTaken = (error: unknown) =>
  isUniqueViolation(error, 'discounts.code')

// What the customers keep of the orders with this discount, as the money
// spent in customers/stats.ts: only in the shop's currency. discounts.id by
// name, as Drizzle leaves the table out of a query on one table.
const revenue =
  sql<number>`(SELECT coalesce(sum(used.total - used.returned_total), 0) FROM orders AS used WHERE used.discount_id = discounts.id AND used.status NOT IN ('cancelled', 'returned') AND used.currency = (SELECT currency FROM settings WHERE id = ${SETTINGS_ID}))`.as(
    'revenue',
  )

const toApiDiscount = (row: { discount: DiscountRow; revenue: number }) => {
  const { discount } = row
  return {
    id: discount.id,
    code: discount.code,
    description: discount.description,
    type: discount.type,
    value: discount.value,
    minTotal: discount.minTotal,
    segments: discount.segments,
    startsAt: discount.startsAt,
    endsAt: discount.endsAt,
    maxUses: discount.maxUses,
    oncePerCustomer: discount.oncePerCustomer,
    isActive: discount.isActive,
    status: discountStatus(discount),
    usedCount: discount.usedCount,
    revenue: row.revenue,
    createdAt: discount.createdAt,
    updatedAt: discount.updatedAt,
  }
}

const findDiscount = async (db: Db, id: number) => {
  const row = await db
    .select({ discount: discounts, revenue })
    .from(discounts)
    .where(eq(discounts.id, id))
    .get()
  return row ? toApiDiscount(row) : null
}

// discountStatus() from shopdesk-shared/discounts in SQL, to filter by it
const statusColumn = () => {
  const now = new Date().toISOString()
  return sql`CASE WHEN NOT ${discounts.isActive} THEN 'inactive' WHEN ${discounts.endsAt} <= ${now} THEN 'expired' WHEN ${discounts.usedCount} >= ${discounts.maxUses} THEN 'used_up' WHEN ${discounts.startsAt} > ${now} THEN 'scheduled' ELSE 'active' END`
}

const sortColumns = {
  id: discounts.id,
  code: discounts.code,
  startsAt: discounts.startsAt,
  endsAt: discounts.endsAt,
  usedCount: discounts.usedCount,
  revenue: sql`revenue`,
  createdAt: discounts.createdAt,
  updatedAt: discounts.updatedAt,
}
const listQuery = discountListQuery(sortColumns)

export const discountsRoutes = new Hono<AppEnv>()

discountsRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_DISCOUNTS),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    const { page, limit, sort, order, q, status } = query.data

    const where = and(
      q
        ? or(contains(discounts.code, q), contains(discounts.description, q))
        : undefined,
      status ? eq(statusColumn(), status) : undefined,
    )
    const direction = order === 'desc' ? desc : asc
    const db = getDb(c.env.DB)
    const [rows, [totalRow]] = await db.batch([
      db
        .select({ discount: discounts, revenue })
        .from(discounts)
        .where(where)
        .orderBy(direction(sortColumns[sort]), direction(discounts.id))
        .limit(limit)
        .offset((page - 1) * limit),
      db.select({ total: count() }).from(discounts).where(where),
    ])
    return c.json({ data: rows.map(toApiDiscount), total: totalRow.total })
  },
)

discountsRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_DISCOUNTS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const discount = await findDiscount(getDb(c.env.DB), id)
    return discount ? c.json({ discount }) : notFound(c)
  },
)

discountsRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_DISCOUNT),
  async (c) => {
    const body = await readJson(c, createDiscountBody)
    if (body.response) return body.response
    const wrong = wrongDiscountFields({ ...body.data, usedCount: 0 })
    if (wrong.length) return invalidFields(c, wrong)

    try {
      const discount = await getDb(c.env.DB)
        .insert(discounts)
        .values(body.data)
        .returning()
        .get()
      return c.json({ discount: toApiDiscount({ discount, revenue: 0 }) }, 201)
    } catch (error) {
      if (isCodeTaken(error)) return codeTaken(c)
      throw error
    }
  },
)

// Changes only the orders to come: those that used it have a copy
discountsRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_DISCOUNT),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateDiscountBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    const current = await db
      .select()
      .from(discounts)
      .where(eq(discounts.id, id))
      .get()
    if (!current) return notFound(c)
    const wrong = wrongDiscountFields({ ...current, ...body.data })
    if (wrong.length) return invalidFields(c, wrong)

    if (Object.keys(body.data).length > 0) {
      try {
        await db.update(discounts).set(body.data).where(eq(discounts.id, id))
      } catch (error) {
        if (isCodeTaken(error)) return codeTaken(c)
        // An order used it since it was read
        if (isCheckViolation(error, 'discounts_uses_check')) {
          return invalidFields(c, ['maxUses'])
        }
        throw error
      }
    }
    const discount = await findDiscount(db, id)
    return discount ? c.json({ discount }) : notFound(c)
  },
)

// Only one that no order has, also no cancelled one, or the shop could no
// longer tell what a campaign brought. Such a one is switched off.
discountsRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_DISCOUNT),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const db = getDb(c.env.DB)
    const [{ total }] = await db
      .select({ total: count() })
      .from(orders)
      .where(eq(orders.discountId, id))
    if (total > 0) return c.json({ error: 'has_orders', count: total }, 409)
    const deleted = await db
      .delete(discounts)
      .where(eq(discounts.id, id))
      .returning({ id: discounts.id })
      .get()
    return deleted ? c.body(null, 204) : notFound(c)
  },
)
