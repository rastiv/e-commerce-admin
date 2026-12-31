import { and, eq, isNull, sql } from 'drizzle-orm'
import { discountOn } from 'shopdesk-shared/discounts'
import { customers, orders } from '../db/schema'
import { addUse, findDiscountFor, refusalOf } from '../discounts/use'
import { personSearch, toSearch } from '../lib/search'
import { sum } from '../lib/sum'
import { readSettings } from '../settings/read'
import {
  feeOf,
  findShippingMethod,
  findVariants,
  isPaymentActive,
  shippingPriceOf,
} from './terms'
import { insertEvent, insertItems, isOutOfStock, takeStock } from './write'
import type * as z from 'zod'
import type { ApiUser } from '../auth/user'
import type { Db } from '../db'
import type { createOrderBody } from './fields'
import type { OrderRefusal } from './refusals'
import type { Statement } from './write'

type NewOrder = z.output<typeof createOrderBody>

// The order just added in the same batch: the ids only go up
const newId = sql`(SELECT max(id) FROM orders)`

const findCustomer = (db: Db, { customerId, email }: NewOrder) =>
  db
    .select({
      id: customers.id,
      email: customers.email,
      isActive: customers.isActive,
    })
    .from(customers)
    .where(
      email === undefined
        ? eq(customers.id, customerId!)
        : eq(customers.email, email),
    )
    .get()

// A new email makes a guest
const addGuest = (
  db: Db,
  email: string,
  { firstName, lastName, phone }: NewOrder,
) =>
  db
    .insert(customers)
    .values({
      email,
      firstName,
      lastName,
      phone,
      search: personSearch({ firstName, lastName, email }),
    })
    // Another order of the same guest may have just added it
    .onConflictDoNothing({ target: customers.email })

const addConsent = (db: Db, email: string) =>
  db
    .update(customers)
    .set({ marketingConsentAt: new Date().toISOString() })
    .where(
      and(eq(customers.email, email), isNull(customers.marketingConsentAt)),
    )

// Makes an order with its customer, items, stock and discount in one
// transaction, and gives its id, or why it cannot be made
export const createOrder = async (
  db: Db,
  user: ApiUser,
  body: NewOrder,
): Promise<{ id: number; refusal?: never } | { refusal: OrderRefusal }> => {
  const {
    items,
    customerId: _customerId,
    email,
    marketingConsent,
    discountCode,
    shippingMethodId,
    ...values
  } = body
  const [known, method, shop, variants] = await Promise.all([
    findCustomer(db, body),
    findShippingMethod(db, shippingMethodId),
    readSettings(db),
    findVariants(
      db,
      items.map(({ variantId }) => variantId),
    ),
  ])

  const errors = items.flatMap(({ variantId }, index) =>
    variants.has(variantId) ? [] : [`items.${index}.variantId`],
  )
  // An email that no customer has is a new guest's
  const customerEmail = known ? known.email : email
  const canOrder = known ? known.isActive : customerEmail !== undefined
  if (!canOrder) errors.push(email === undefined ? 'customerId' : 'email')
  if (!isPaymentActive(values.paymentMethod, shop)) {
    errors.push('paymentMethod')
  }
  if (customerEmail === undefined || !method || errors.length) {
    const fields = method ? errors : [...errors, 'shippingMethodId']
    return { refusal: { error: 'invalid_request', fields } }
  }
  const missing = items.flatMap(({ variantId, quantity }, index) =>
    variants.get(variantId)!.stock < quantity
      ? [`items.${index}.quantity`]
      : [],
  )
  if (missing.length) {
    return { refusal: { error: 'out_of_stock', fields: missing } }
  }

  const itemsTotal = sum(
    items.map((item) => variants.get(item.variantId)!.price * item.quantity),
  )
  const { discount, refusal } =
    discountCode === null
      ? {}
      : await findDiscountFor(db, discountCode, {
          customerId: known?.id,
          itemsTotal,
        })
  if (refusal) {
    return { refusal: { error: 'discount_refused', reason: refusal } }
  }
  const discountTotal = discount ? discountOn(itemsTotal, discount) : 0
  // Free from the price of the items, so a code never adds a shipping price
  const shippingPrice = shippingPriceOf(method, itemsTotal)
  const paymentFee = feeOf(values.paymentMethod, shop)
  const total = itemsTotal + shippingPrice + paymentFee - discountTotal

  const customerStatements: Array<Statement> = [
    ...(known ? [] : [addGuest(db, customerEmail, body)]),
    ...(marketingConsent ? [addConsent(db, customerEmail)] : []),
  ]
  try {
    const results = (await db.batch([
      ...customerStatements,
      db
        .insert(orders)
        .values({
          ...values,
          customerId:
            known?.id ??
            sql`(SELECT id FROM customers WHERE email = ${customerEmail})`,
          email: customerEmail,
          shippingMethodId,
          shippingNames: method.names,
          currency: shop.currency,
          vatRate: shop.vatRate,
          returnDays: shop.returnDays,
          itemsTotal,
          shippingPrice,
          paymentFee,
          total,
          ...(discount && {
            discountId: discount.id,
            discountCode: discount.code,
            discountType: discount.type,
            discountValue: discount.value,
            discountTotal,
          }),
          search: personSearch({ ...values, email: customerEmail }),
          citySearch: toSearch(values.city),
        })
        .returning({ id: orders.id }),
      insertItems(db, newId, items, variants),
      insertEvent(db, newId, {
        type: 'created',
        user,
        details: { amount: total },
      }),
      ...takeStock(db, items),
      ...(discount ? [addUse(db, discount.id)] : []),
    ] as unknown as [Statement])) as Array<unknown>
    const [{ id }] = results[customerStatements.length] as [{ id: number }]
    return { id }
  } catch (error) {
    if (isOutOfStock(error)) return { refusal: { error: 'out_of_stock' } }
    const reason = refusalOf(error)
    if (reason) return { refusal: { error: 'discount_refused', reason } }
    throw error
  }
}
