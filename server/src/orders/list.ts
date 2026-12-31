import { and, count, eq, gte, lt, lte, max, or, sql } from 'drizzle-orm'
import { isCompleted, orderBalance } from 'shopdesk-shared/orders'
import { discounts, orders } from '../db/schema'
import { contains, pageOf } from '../lib/list'
import { toSearch } from '../lib/search'
import { findMethods } from '../shipping/read'
import { orderListQuery } from './fields'
import { refundDue } from './refund-due'
import type * as z from 'zod'
import type { OrderStatusFilter } from 'shopdesk-shared/orders'
import type { Db } from '../db'

const sortColumns = {
  id: [orders.id],
  createdAt: [orders.createdAt],
  customer: [orders.lastName, orders.firstName],
  status: [orders.status],
  paymentStatus: [orders.paymentStatus],
  total: [orders.total],
}
export const listQuery = orderListQuery(sortColumns)
type ListQuery = z.output<typeof listQuery>

// isCompleted() from shopdesk-shared/orders in SQL, to filter by it. For these
// two statuses the balance is what is kept less what is paid.
const completed = () =>
  sql`(${orders.status} IN ('delivered', 'partially_returned') AND ${orders.total} - ${orders.returnedTotal} = ${orders.paidTotal} - ${orders.refundedTotal} AND strftime('%Y-%m-%dT%H:%M:%fZ', ${orders.deliveredAt}, '+' || ${orders.returnDays} || ' days') < ${new Date().toISOString()})`

const hasStatus = (status: OrderStatusFilter) => {
  if (status === 'completed') return completed()
  return status === 'delivered'
    ? and(eq(orders.status, status), sql`NOT ${completed()}`)
    : eq(orders.status, status)
}

const matches = ({ q, ...filters }: ListQuery) => {
  // q is the number of an order, with or without #, or a part of the name or
  // the email
  const number = q && /^#?(\d{1,15})$/.exec(q)?.[1]
  return and(
    q
      ? or(
          contains(orders.search, toSearch(q)),
          number ? eq(orders.id, Number(number)) : undefined,
        )
      : undefined,
    filters.status ? hasStatus(filters.status) : undefined,
    filters.paymentStatus === undefined
      ? undefined
      : filters.paymentStatus === 'refund_due'
        ? refundDue
        : eq(orders.paymentStatus, filters.paymentStatus),
    filters.customerId ? eq(orders.customerId, filters.customerId) : undefined,
    filters.discountId ? eq(orders.discountId, filters.discountId) : undefined,
    filters.paymentMethod
      ? eq(orders.paymentMethod, filters.paymentMethod)
      : undefined,
    filters.shippingMethodId
      ? eq(orders.shippingMethodId, filters.shippingMethodId)
      : undefined,
    filters.minTotal === undefined
      ? undefined
      : gte(orders.total, filters.minTotal),
    filters.maxTotal === undefined
      ? undefined
      : lte(orders.total, filters.maxTotal),
    // In the format of the column, so that text compares in time order
    filters.from
      ? gte(orders.createdAt, new Date(filters.from).toISOString())
      : undefined,
    filters.to
      ? lt(orders.createdAt, new Date(filters.to).toISOString())
      : undefined,
  )
}

// A page of the orders, and how many match
export const listOrders = async (db: Db, query: ListQuery) => {
  const { sort } = query
  const where = matches(query)
  const { limit, offset, direction } = pageOf(query)
  const [rows, [totalRow]] = await db.batch([
    db
      .select({
        id: orders.id,
        customerId: orders.customerId,
        firstName: orders.firstName,
        lastName: orders.lastName,
        email: orders.email,
        status: orders.status,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        total: orders.total,
        returnedTotal: orders.returnedTotal,
        paidTotal: orders.paidTotal,
        refundedTotal: orders.refundedTotal,
        returnDays: orders.returnDays,
        deliveredAt: orders.deliveredAt,
        currency: orders.currency,
        discountCode: orders.discountCode,
        // How many pieces, over all the items. orders.id by name, as Drizzle
        // leaves the table out of a query on one table.
        itemCount:
          sql<number>`(SELECT coalesce(sum(item.quantity), 0) FROM order_items AS item WHERE item.order_id = orders.id)`.as(
            'item_count',
          ),
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
      })
      .from(orders)
      .where(where)
      .orderBy(...sortColumns[sort].map(direction), direction(orders.id))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(orders).where(where),
  ])
  return {
    data: rows.map(
      ({ paidTotal, refundedTotal, returnDays, deliveredAt, ...row }) => {
        const money = { ...row, paidTotal, refundedTotal }
        return {
          ...row,
          balance: orderBalance(money),
          isCompleted: isCompleted({ ...money, returnDays, deliveredAt }),
        }
      },
    ),
    total: totalRow.total,
  }
}

// What the filters of the list offer: the shipping methods and the codes of the
// discounts, for a role that sees the orders but not the settings or the
// discounts, and the highest total
export const listFilters = async (db: Db, lang?: string) => {
  const [methods, codes, [highest]] = await Promise.all([
    findMethods(db, lang),
    db
      .select({ id: discounts.id, code: discounts.code })
      .from(discounts)
      .orderBy(discounts.code),
    db.select({ total: max(orders.total) }).from(orders),
  ])
  return {
    shippingMethods: methods.map(({ id, name }) => ({ id, name })),
    discounts: codes,
    maxTotal: highest.total ?? 0,
  }
}
