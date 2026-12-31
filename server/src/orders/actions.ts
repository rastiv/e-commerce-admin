import { and, eq } from 'drizzle-orm'
import { NEXT_STATUSES, orderBalance } from 'shopdesk-shared/orders'
import { orders } from '../db/schema'
import { removeUse } from '../discounts/use'
import { openOrder } from './read'
import { changeOrder, takeStock, unchanged } from './write'
import type * as z from 'zod'
import type { ApiUser } from '../auth/user'
import type { Db } from '../db'
import type { OrderItemRow } from '../db/schema'
import type { paymentBody, statusBody } from './fields'
import type { OrderRefusal } from './refusals'

// Each gives why it cannot be done, or null once it is done

// All that the customer still has
const putBack = (items: Array<OrderItemRow>) =>
  items.map(({ variantId, quantity, returnedQuantity }) => ({
    variantId,
    quantity: returnedQuantity - quantity,
  }))

// Moves an order forward, or cancels it
export const setStatus = async (
  db: Db,
  user: ApiUser,
  id: number,
  { status, version }: z.output<typeof statusBody>,
): Promise<OrderRefusal | null> => {
  // Only for the type: no order goes back to new, and a return has a route
  // of its own
  if (
    status === 'new' ||
    status === 'returned' ||
    status === 'partially_returned'
  ) {
    return { error: 'status_not_allowed' }
  }

  const found = await openOrder(db, id, version)
  if (found.refusal) return found.refusal
  const { order, items } = found
  if (!NEXT_STATUSES[order.status].includes(status)) {
    return { error: 'status_not_allowed' }
  }

  const now = new Date().toISOString()
  const changed = await changeOrder(
    db,
    order,
    {
      status,
      ...(status === 'processing' && { processedAt: now }),
      ...(status === 'packed' && { packedAt: now }),
      ...(status === 'shipped' && { shippedAt: now }),
      ...(status === 'delivered' && { deliveredAt: now }),
      ...(status === 'cancelled' && { cancelledAt: now }),
    },
    { type: status, user },
    // The items of a cancelled order go back in stock, and its discount
    // can be used again
    status === 'cancelled'
      ? [
          ...takeStock(db, putBack(items), unchanged(order)),
          ...(order.discountId === null
            ? []
            : [removeUse(db, order.discountId, unchanged(order))]),
        ]
      : [],
  )
  return changed ? null : { error: 'order_changed' }
}

// Records that the customer paid what is due, or got back what is owed. The
// demo moves no real money.
export const settlePayment = async (
  db: Db,
  user: ApiUser,
  id: number,
  { action, version }: z.output<typeof paymentBody>,
): Promise<OrderRefusal | null> => {
  const found = await openOrder(db, id, version)
  if (found.refusal) return found.refusal
  const { order } = found
  const isPay = action === 'pay'
  const balance = orderBalance(order)
  if (isPay ? balance <= 0 : balance >= 0) return { error: 'nothing_due' }

  const now = new Date().toISOString()
  const changed = await changeOrder(
    db,
    order,
    isPay
      ? { paidTotal: order.paidTotal + balance, paidAt: now }
      : { refundedTotal: order.refundedTotal - balance, refundedAt: now },
    {
      type: isPay ? 'paid' : 'refunded',
      user,
      details: { amount: Math.abs(balance) },
    },
  )
  return changed ? null : { error: 'order_changed' }
}

// Only a cancelled order that no money was ever paid for: its payments and
// refunds are in its history, and must stay in the journal of payments
export const deleteOrder = async (
  db: Db,
  id: number,
): Promise<OrderRefusal | null> => {
  const order = await db.select().from(orders).where(eq(orders.id, id)).get()
  if (!order) return { error: 'not_found' }
  if (order.status !== 'cancelled') return { error: 'order_not_cancelled' }
  if (order.paidTotal > 0) return { error: 'has_payments' }
  // Not if it was paid or changed in the meantime
  const deleted = await db
    .delete(orders)
    .where(and(eq(orders.id, id), eq(orders.version, order.version)))
    .returning({ id: orders.id })
  return deleted.length ? null : { error: 'order_changed' }
}
