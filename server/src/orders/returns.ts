import { and, eq, sql } from 'drizzle-orm'
import { returnedTotalOf } from 'shopdesk-shared/discounts'
import { canReturn, isReturnOver } from 'shopdesk-shared/orders'
import { orderItems } from '../db/schema'
import { sum } from '../lib/sum'
import { openOrder } from './read'
import { changeOrder, takeStock, unchanged } from './write'
import type * as z from 'zod'
import type { ApiUser } from '../auth/user'
import type { Db } from '../db'
import type { returnBody } from './fields'
import type { OrderRefusal } from './refusals'

// Takes back some pieces or all of them, and puts them in stock. The money is
// given back apart, with settlePayment(). Gives why it cannot, or null once it
// is done.
export const returnItems = async (
  db: Db,
  user: ApiUser,
  id: number,
  body: z.output<typeof returnBody>,
): Promise<OrderRefusal | null> => {
  const found = await openOrder(db, id, body.version)
  if (found.refusal) return found.refusal
  const { order, items } = found
  if (!canReturn(order.status)) return { error: 'status_not_allowed' }
  if (isReturnOver(order)) return { error: 'return_expired' }

  const own = new Map(items.map((item) => [item.id, item]))
  const errors = body.items.flatMap((item, index) => {
    const ordered = own.get(item.id)
    if (!ordered) return [`items.${index}.id`]
    return item.quantity > ordered.quantity - ordered.returnedQuantity
      ? [`items.${index}.quantity`]
      : []
  })
  if (errors.length) return { error: 'invalid_request', fields: errors }

  const returned = body.items.map(({ id: itemId, quantity }) => ({
    id: itemId,
    quantity,
    sku: own.get(itemId)!.sku,
    price: own.get(itemId)!.price,
    variantId: own.get(itemId)!.variantId,
  }))
  const keptBefore = sum(
    items.map((item) => item.quantity - item.returnedQuantity),
  )
  const back = new Map(returned.map((item) => [item.id, item.quantity]))
  // Less their share of the discount
  const returnedTotal = returnedTotalOf(
    order,
    items.map((item) => ({
      price: item.price,
      returnedQuantity: item.returnedQuantity + (back.get(item.id) ?? 0),
    })),
  )
  const amount = returnedTotal - order.returnedTotal
  const isWhole = sum(returned.map((item) => item.quantity)) === keptBefore
  const now = new Date().toISOString()
  const guard = unchanged(order)
  const json = JSON.stringify(returned)

  const changed = await changeOrder(
    db,
    order,
    {
      status: isWhole ? 'returned' : 'partially_returned',
      returnedTotal,
      returnedAt: now,
      // A customer who kept some of it has received it
      ...(!isWhole && !order.deliveredAt && { deliveredAt: now }),
    },
    {
      type: 'returned',
      user,
      details: {
        amount,
        items: returned.map(({ sku, quantity }) => ({ sku, quantity })),
      },
    },
    [
      ...takeStock(
        db,
        returned.map(({ variantId, quantity }) => ({
          variantId,
          quantity: -quantity,
        })),
        guard,
      ),
      db
        .update(orderItems)
        .set({
          returnedQuantity: sql`${orderItems.returnedQuantity} + (SELECT value ->> 'quantity' FROM json_each(${json}) WHERE value ->> 'id' = ${orderItems.id})`,
        })
        .where(
          and(
            eq(orderItems.orderId, id),
            sql`${orderItems.id} IN (SELECT value ->> 'id' FROM json_each(${json}))`,
            guard,
          ),
        ),
    ],
  )
  return changed ? null : { error: 'order_changed' }
}
