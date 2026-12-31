import { asc, eq } from 'drizzle-orm'
import { isCompleted, orderBalance, returnUntil } from 'shopdesk-shared/orders'
import { orderEvents, orderItems, orders, productVariants } from '../db/schema'
import type { Db } from '../db'
import type { OrderItemRow, OrderRow } from '../db/schema'
import type { OrderRefusal } from './refusals'

type Names = Record<string, string>

// The name in the language asked for, or else in the default one, which
// comes first
const nameIn = (names: Names, lang?: string) =>
  (lang && names[lang]) || Object.values(names)[0]

// The fields the API sends, listed one by one, so a new column is not sent by
// accident
const toApiOrder = (order: OrderRow, lang?: string) => ({
  id: order.id,
  // Goes up with each change. Sent back with one, it must still be this.
  version: order.version,
  customerId: order.customerId,
  status: order.status,
  paymentMethod: order.paymentMethod,
  paymentStatus: order.paymentStatus,
  email: order.email,
  firstName: order.firstName,
  lastName: order.lastName,
  phone: order.phone,
  country: order.country,
  city: order.city,
  postalCode: order.postalCode,
  address: order.address,
  shippingMethodId: order.shippingMethodId,
  shippingName: nameIn(order.shippingNames, lang),
  currency: order.currency,
  vatRate: order.vatRate,
  itemsTotal: order.itemsTotal,
  // As it was when it was ordered, or null without one
  discountId: order.discountId,
  discountCode: order.discountCode,
  discountType: order.discountType,
  discountValue: order.discountValue,
  discountTotal: order.discountTotal,
  shippingPrice: order.shippingPrice,
  paymentFee: order.paymentFee,
  total: order.total,
  returnedTotal: order.returnedTotal,
  paidTotal: order.paidTotal,
  refundedTotal: order.refundedTotal,
  // Above 0 is still to be paid, and below 0 is to be refunded
  balance: orderBalance(order),
  returnDays: order.returnDays,
  // The last moment for a return, once it is delivered
  returnUntil: returnUntil(order),
  isCompleted: isCompleted(order),
  note: order.note,
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
  processedAt: order.processedAt,
  packedAt: order.packedAt,
  shippedAt: order.shippedAt,
  deliveredAt: order.deliveredAt,
  cancelledAt: order.cancelledAt,
  returnedAt: order.returnedAt,
  paidAt: order.paidAt,
  refundedAt: order.refundedAt,
})

export const orderDetails = async (db: Db, id: number, lang?: string) => {
  const [[order], items, events] = await db.batch([
    db.select().from(orders).where(eq(orders.id, id)),
    db
      .select({ item: orderItems, productId: productVariants.productId })
      .from(orderItems)
      .leftJoin(productVariants, eq(productVariants.id, orderItems.variantId))
      .where(eq(orderItems.orderId, id))
      .orderBy(asc(orderItems.id)),
    db
      .select({
        id: orderEvents.id,
        type: orderEvents.type,
        // null for the customer or the shop itself
        userName: orderEvents.userName,
        details: orderEvents.details,
        createdAt: orderEvents.createdAt,
      })
      .from(orderEvents)
      .where(eq(orderEvents.orderId, id))
      .orderBy(asc(orderEvents.id)),
  ])
  if (!(order as OrderRow | undefined)) return null
  return {
    ...toApiOrder(order, lang),
    items: items.map(({ item, productId }) => ({
      id: item.id,
      // null once the variant is deleted
      variantId: item.variantId,
      productId,
      name: nameIn(item.names, lang),
      sku: item.sku,
      color: item.color,
      size: item.size,
      price: item.price,
      quantity: item.quantity,
      returnedQuantity: item.returnedQuantity,
    })),
    // From the first to the last
    events,
  }
}

type FoundOrder = {
  order: OrderRow
  items: Array<OrderItemRow>
  refusal?: never
}

// An order with its items, to change them, or why it cannot be changed: it is
// gone, or the user was looking at an older version of it
export const openOrder = async (
  db: Db,
  id: number,
  version: number | undefined,
): Promise<FoundOrder | { refusal: OrderRefusal }> => {
  const [[order], items] = await db.batch([
    db.select().from(orders).where(eq(orders.id, id)),
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
  ])
  if (!(order as OrderRow | undefined)) {
    return { refusal: { error: 'not_found' } }
  }
  return version !== undefined && version !== order.version
    ? { refusal: { error: 'order_changed' } }
    : { order, items }
}
