import { Hono } from 'hono'
import { and, asc, desc, eq, gte, lt, or, sql } from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { includedVat } from 'shopdesk-shared/vat'
import { getDb } from '../db'
import { orderEvents, orders } from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { contains } from '../lib/list'
import { toSearch } from '../lib/search'
import { readQuery } from '../lib/validation'
import { paymentExportQuery, paymentListQuery } from '../payments/fields'
import type { PaymentEvent } from 'shopdesk-shared/orders'
import type { PaymentFilters } from '../payments/fields'
import type { AppEnv } from '../types'

// The most payments one export takes, to stay in the Worker's time. More than
// that is refused and never cut, as a file with missing rows looks whole.
const EXPORT_LIMIT = 5000

// The journal of payments. It has no table of its own: each payment and refund
// is already an event of its order, added in the same transaction and never
// changed, so the two cannot differ.

// Word for word the condition of order_events_payments_index, or SQLite reads
// the whole history
const isPayment = sql`${orderEvents.type} IN ('paid', 'refunded')`

// Always above 0: the type says which way the money went
const amount = sql<number>`CAST(${orderEvents.details} ->> 'amount' AS INTEGER)`
// Below 0 for a refund
const signedAmount = sql<number>`CASE ${orderEvents.type} WHEN 'refunded' THEN -${amount} ELSE ${amount} END`
// includedVat() from shopdesk-shared/vat in SQL, for each payment by itself,
// so the sum is that of the rows
const vat = sql`CAST(round(1.0 * ${amount} * ${orders.vatRate} / (10000 + ${orders.vatRate})) AS INTEGER)`

const matches = ({ q, type, paymentMethod, from, to }: PaymentFilters) => {
  const number = q && /^#?(\d{1,15})$/.exec(q)?.[1]
  return and(
    isPayment,
    q
      ? or(
          contains(orders.search, toSearch(q)),
          number ? eq(orders.id, Number(number)) : undefined,
        )
      : undefined,
    type ? eq(orderEvents.type, type) : undefined,
    paymentMethod ? eq(orders.paymentMethod, paymentMethod) : undefined,
    // In the format of the column, so that text compares in time order
    from ? gte(orderEvents.createdAt, new Date(from).toISOString()) : undefined,
    to ? lt(orderEvents.createdAt, new Date(to).toISOString()) : undefined,
  )
}

const columns = {
  id: orderEvents.id,
  orderId: sql<number>`${orders.id}`.as('order_number'),
  customerId: orders.customerId,
  firstName: orders.firstName,
  lastName: orders.lastName,
  type: sql<PaymentEvent>`${orderEvents.type}`.as('type'),
  paymentMethod: orders.paymentMethod,
  amount: amount.as('amount'),
  // The order's own, which may no longer be the shop's
  currency: orders.currency,
  vatRate: orders.vatRate,
  // null for the customer, such as a card payment
  userName: orderEvents.userName,
  createdAt: sql<string>`${orderEvents.createdAt}`.as('paid_at'),
}

const withVat = <T extends { amount: number; vatRate: number }>(row: T) => ({
  ...row,
  vat: includedVat(row.amount, row.vatRate),
})

export const paymentsRoutes = new Hono<AppEnv>()

// A page of the journal, and the totals of all that matches, for each currency
// by itself
paymentsRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_PAYMENTS),
  async (c) => {
    const query = readQuery(c, paymentListQuery)
    if (query.response) return query.response
    const { page, limit, sort, order, ...filters } = query.data
    const where = matches(filters)
    const direction = order === 'desc' ? desc : asc
    const sumOf = (type: PaymentEvent, value: typeof vat) =>
      sql<number>`sum(CASE ${orderEvents.type} WHEN ${type} THEN ${value} ELSE 0 END)`

    const db = getDb(c.env.DB)
    const [rows, totals] = await db.batch([
      db
        .select(columns)
        .from(orderEvents)
        .innerJoin(orders, eq(orders.id, orderEvents.orderId))
        .where(where)
        .orderBy(
          direction(sort === 'amount' ? signedAmount : orderEvents.createdAt),
          direction(orderEvents.id),
        )
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({
          currency: orders.currency,
          count: sql<number>`count(*)`.as('payment_count'),
          received: sumOf('paid', amount).as('received'),
          refunded: sumOf('refunded', amount).as('refunded'),
          receivedVat: sumOf('paid', vat).as('received_vat'),
          refundedVat: sumOf('refunded', vat).as('refunded_vat'),
        })
        .from(orderEvents)
        .innerJoin(orders, eq(orders.id, orderEvents.orderId))
        .where(where)
        .groupBy(orders.currency)
        .orderBy(sql`payment_count DESC`, orders.currency),
    ])
    return c.json({
      data: rows.map(withVat),
      total: totals.reduce((sum, row) => sum + row.count, 0),
      totals: totals.map(
        ({ currency, received, refunded, receivedVat, refundedVat }) => ({
          currency,
          received,
          refunded,
          net: received - refunded,
          // The part of the net that is VAT
          vat: receivedVat - refundedVat,
        }),
      ),
    })
  },
)

// All that matches, from the first to the last, for a file. The client writes
// it, as it knows the language and the time zone.
paymentsRoutes.get(
  '/export',
  requirePermission(PERMISSIONS.VIEW_PAYMENTS),
  async (c) => {
    const query = readQuery(c, paymentExportQuery)
    if (query.response) return query.response
    const rows = await getDb(c.env.DB)
      .select(columns)
      .from(orderEvents)
      .innerJoin(orders, eq(orders.id, orderEvents.orderId))
      .where(matches(query.data))
      .orderBy(orderEvents.createdAt, orderEvents.id)
      .limit(EXPORT_LIMIT + 1)
    if (rows.length > EXPORT_LIMIT) {
      return c.json({ error: 'export_limit', count: EXPORT_LIMIT }, 409)
    }
    return c.json({ data: rows.map(withVat) })
  },
)
