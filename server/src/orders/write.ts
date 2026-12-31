import { and, eq, sql } from 'drizzle-orm'
import { paymentStatusOf } from 'shopdesk-shared/orders'
import { orderEvents, orderItems, orders, productVariants } from '../db/schema'
import { isCheckViolation } from '../lib/db-errors'
import type { SQL } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { OrderEvent } from 'shopdesk-shared/orders'
import type { ApiUser } from '../auth/user'
import type { Db } from '../db'
import type { OrderEventDetails, OrderRow } from '../db/schema'
import type { Variants } from './terms'

// The statements that change an order. They run together in one batch, which is
// a transaction.

export type Statement = BatchItem<'sqlite'>
export type NewItem = { variantId: number; quantity: number }

export const insertItems = (
  db: Db,
  orderId: number | SQL,
  items: Array<NewItem>,
  variants: Variants,
  guard: SQL = sql`true`,
) => {
  const rows = items.map(({ variantId, quantity }) => {
    const { names, sku, color, size, price } = variants.get(variantId)!
    return { variantId, names, sku, color, size, price, quantity }
  })
  // The columns in the order of the schema, as in routes/products.ts. ->
  // keeps the names JSON.
  return db
    .insert(orderItems)
    .select(
      sql`SELECT NULL, ${orderId}, value ->> 'variantId', value -> 'names', value ->> 'sku', value ->> 'color', value ->> 'size', value ->> 'price', value ->> 'quantity', 0 FROM json_each(${JSON.stringify(rows)}) WHERE ${guard}`,
    )
}

// Takes pieces out of the stock, or puts them back with a number below 0.
// The database refuses a stock below 0, which undoes the whole batch, so two
// orders cannot both take the last piece.
export const takeStock = (
  db: Db,
  changes: Array<{ variantId: number | null; quantity: number }>,
  guard: SQL = sql`true`,
): Array<Statement> => {
  const rows = changes.filter(
    ({ variantId, quantity }) => variantId !== null && quantity !== 0,
  )
  if (!rows.length) return []
  const json = JSON.stringify(rows)
  return [
    db
      .update(productVariants)
      .set({
        stock: sql`${productVariants.stock} - (SELECT sum(value ->> 'quantity') FROM json_each(${json}) WHERE value ->> 'variantId' = ${productVariants.id})`,
      })
      .where(
        and(
          sql`${productVariants.id} IN (SELECT value ->> 'variantId' FROM json_each(${json}))`,
          guard,
        ),
      ),
  ]
}

export const isOutOfStock = (error: unknown) =>
  isCheckViolation(error, 'product_variants_stock_check')

// True only while the order is still the one that was read
export const unchanged = ({ id, version }: OrderRow) =>
  sql`EXISTS (SELECT 1 FROM orders AS current WHERE current.id = ${id} AND current.version = ${version})`

type NewEvent = { type: OrderEvent; user: ApiUser; details?: OrderEventDetails }

export const insertEvent = (
  db: Db,
  orderId: number | SQL,
  { type, user, details }: NewEvent,
  guard: SQL = sql`true`,
) =>
  db
    .insert(orderEvents)
    .select(
      sql`SELECT NULL, ${orderId}, ${type}, ${user.id}, ${`${user.firstName} ${user.lastName}`}, ${details ? JSON.stringify(details) : null}, ${new Date().toISOString()} WHERE ${guard}`,
    )

// Changes an order in one transaction, and adds the change to its history. The
// other statements carry the unchanged() guard and run before the version goes
// up, so if someone else changed the order in the meantime, nothing happens
// and this is false.
export const changeOrder = async (
  db: Db,
  order: OrderRow,
  changes: Partial<typeof orders.$inferInsert>,
  event: NewEvent,
  statements: Array<Statement> = [],
): Promise<boolean> => {
  const next = { ...order, ...changes }
  const results = await db.batch([
    ...statements,
    insertEvent(db, order.id, event, unchanged(order)),
    db
      .update(orders)
      .set({
        ...changes,
        paymentStatus: paymentStatusOf(next),
        version: order.version + 1,
      })
      .where(and(eq(orders.id, order.id), eq(orders.version, order.version)))
      .returning({ id: orders.id }),
  ] as unknown as [Statement])
  return (results.at(-1) as Array<unknown>).length > 0
}
