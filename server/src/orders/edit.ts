import { and, eq, sql } from 'drizzle-orm'
import { discountOn } from 'shopdesk-shared/discounts'
import { orderItems } from '../db/schema'
import { personSearch, toSearch } from '../lib/search'
import { sum } from '../lib/sum'
import { readSettings } from '../settings/read'
import { openOrder } from './read'
import {
  feeOf,
  findShippingMethod,
  findVariants,
  isPaymentActive,
  shippingPriceOf,
} from './terms'
import {
  changeOrder,
  insertItems,
  isOutOfStock,
  takeStock,
  unchanged,
} from './write'
import type * as z from 'zod'
import type { ApiUser } from '../auth/user'
import type { Db } from '../db'
import type { OrderItemRow, OrderRow } from '../db/schema'
import type { updateOrderBody } from './fields'
import type { OrderRefusal } from './refusals'
import type { Variants } from './terms'
import type { NewItem, Statement } from './write'

type SentItems = NonNullable<z.output<typeof updateOrderBody>['items']>

// The items as they are sent, split in two: the new ones, and the quantities
// of those that stay, by the id of the item
const splitItems = (items: SentItems) => ({
  added: items.flatMap(({ variantId, quantity }) =>
    variantId === undefined ? [] : [{ variantId, quantity }],
  ),
  kept: new Map(
    items.flatMap(({ id, quantity }) =>
      id === undefined ? [] : [[id, quantity] as const],
    ),
  ),
})
type Split = ReturnType<typeof splitItems>

const itemErrors = (
  items: SentItems,
  current: Array<OrderItemRow>,
  variants: Variants,
) => {
  const ownIds = new Set(current.map(({ id }) => id))
  const ownVariants = new Set(current.map(({ variantId }) => variantId))
  return items.flatMap((item, index) => {
    if (item.id !== undefined) {
      return ownIds.has(item.id) ? [] : [`items.${index}.id`]
    }
    // A variant that the order has is changed by the id of its item
    return variants.has(item.variantId!) && !ownVariants.has(item.variantId!)
      ? []
      : [`items.${index}.variantId`]
  })
}

// Those that stay keep the price they were ordered at
const totalOf = (
  { added, kept }: Split,
  current: Array<OrderItemRow>,
  variants: Variants,
) =>
  sum([
    ...current.map(({ id, price }) => price * (kept.get(id) ?? 0)),
    ...added.map(
      ({ variantId, quantity }) => variants.get(variantId)!.price * quantity,
    ),
  ])

// Writes the new list of items, and takes the difference out of the stock
const replaceItems = (
  db: Db,
  order: OrderRow,
  current: Array<OrderItemRow>,
  { added, kept }: Split,
  variants: Variants,
): Array<Statement> => {
  const guard = unchanged(order)
  const quantities = JSON.stringify(
    [...kept].map(([id, quantity]) => ({ id, quantity })),
  )
  const changes: Array<{
    variantId: NewItem['variantId'] | null
    quantity: number
  }> = [
    ...added,
    // Only the difference
    ...current.map((item) => ({
      variantId: item.variantId,
      quantity: (kept.get(item.id) ?? 0) - item.quantity,
    })),
  ]
  return [
    ...takeStock(db, changes, guard),
    db
      .delete(orderItems)
      .where(
        and(
          eq(orderItems.orderId, order.id),
          sql`${orderItems.id} NOT IN (SELECT value ->> 'id' FROM json_each(${quantities}))`,
          guard,
        ),
      ),
    db
      .update(orderItems)
      .set({
        quantity: sql`(SELECT value ->> 'quantity' FROM json_each(${quantities}) WHERE value ->> 'id' = ${orderItems.id})`,
      })
      .where(and(eq(orderItems.orderId, order.id), guard)),
    insertItems(db, order.id, added, variants, guard),
  ]
}

const shortItems = (items: SentItems, variants: Variants) =>
  items.flatMap(({ variantId, quantity }, index) => {
    const stock =
      variantId === undefined ? undefined : variants.get(variantId)?.stock
    return stock !== undefined && stock < quantity
      ? [`items.${index}.quantity`]
      : []
  })

// Changes an order that is still new, or only the note of a later one, and
// works out the money again. Gives why it cannot, or null once it is done.
export const editOrder = async (
  db: Db,
  user: ApiUser,
  id: number,
  { version, ...data }: z.output<typeof updateOrderBody>,
): Promise<OrderRefusal | null> => {
  const { items, shippingMethodId, ...values } = data
  const found = await openOrder(db, id, version)
  if (found.refusal) return found.refusal
  const { order, items: current } = found
  const keys = Object.keys(data)
  if (order.status !== 'new' && keys.some((key) => key !== 'note')) {
    return { error: 'order_locked' }
  }
  // Nothing to change, and nothing for the history
  if (!keys.length) return null

  const split = splitItems(items ?? [])
  const isNewMethod =
    shippingMethodId !== undefined &&
    shippingMethodId !== order.shippingMethodId
  const methodId = shippingMethodId ?? order.shippingMethodId
  const [method, shop, variants] = await Promise.all([
    methodId === null || (!items && !isNewMethod)
      ? null
      : findShippingMethod(db, methodId),
    readSettings(db),
    findVariants(
      db,
      split.added.map(({ variantId }) => variantId),
    ),
  ])

  const errors = itemErrors(items ?? [], current, variants)
  if (isNewMethod && !method) errors.push('shippingMethodId')
  const isNewPayment =
    values.paymentMethod !== undefined &&
    values.paymentMethod !== order.paymentMethod
  if (isNewPayment && !isPaymentActive(values.paymentMethod!, shop)) {
    errors.push('paymentMethod')
  }
  if (errors.length) return { error: 'invalid_request', fields: errors }

  const itemsTotal = items
    ? totalOf(split, current, variants)
    : order.itemsTotal
  // A method that was deleted or turned off keeps its price
  const shippingPrice = method
    ? shippingPriceOf(method, itemsTotal)
    : order.shippingPrice
  const paymentFee = isNewPayment
    ? feeOf(values.paymentMethod!, shop)
    : order.paymentFee

  // On the terms it was ordered with, whatever the discount is now
  const discountTotal =
    order.discountType !== null && order.discountValue !== null
      ? discountOn(itemsTotal, {
          type: order.discountType,
          value: order.discountValue,
        })
      : 0

  try {
    const changed = await changeOrder(
      db,
      order,
      {
        ...values,
        ...(isNewMethod && method
          ? { shippingMethodId, shippingNames: method.names }
          : {}),
        itemsTotal,
        shippingPrice,
        paymentFee,
        discountTotal,
        total: itemsTotal + shippingPrice + paymentFee - discountTotal,
        search: personSearch({ ...order, ...values }),
        ...(values.city !== undefined && {
          citySearch: toSearch(values.city),
        }),
      },
      {
        type: 'edited',
        user,
        details: { fields: keys },
      },
      items ? replaceItems(db, order, current, split, variants) : [],
    )
    return changed ? null : { error: 'order_changed' }
  } catch (error) {
    if (!isOutOfStock(error)) throw error
    const fields = shortItems(items ?? [], variants)
    // Empty when someone else took the last pieces a moment ago
    return { error: 'out_of_stock', ...(fields.length && { fields }) }
  }
}
