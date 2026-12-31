import * as z from 'zod'
import {
  ORDER_STATUSES,
  ORDER_STATUS_FILTERS,
  PAYMENT_METHODS,
  PAYMENT_STATUS_FILTERS,
} from 'shopdesk-shared/orders'
import { addressFields } from '../customers/fields'
import { email } from '../lib/fields'
import { pageQuery, sortQuery } from '../lib/list'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

// The rules for orders that the API accepts. Unknown keys are dropped, so a
// price or a total from the client counts for nothing: the API works them
// out.

const id = z.number().int().positive()
const quantity = z.number().int().min(1).max(999)

const MAX_ORDER_ITEMS = 50

// The version of the order the user was looking at. A change is refused once
// the order has a newer one, as its amounts and items may differ.
const version = z
  .number()
  .int()
  .positive()
  .optional()
  .describe('Of the order as you saw it. A newer one refuses the change.')

const fields = {
  shippingMethodId: id,
  paymentMethod: z.enum(PAYMENT_METHODS),
  // Who gets it. Not always the customer.
  ...addressFields,
  note: z
    .string()
    .trim()
    .max(1000)
    .nullish()
    .transform((value) => (value ? value : null)),
}

// Refuses a list that names something twice
const once =
  <T>(...keys: Array<keyof T & string>) =>
  (list: Array<T>, context: z.RefinementCtx) =>
    list.forEach((item, index) => {
      for (const key of keys) {
        if (
          item[key] !== undefined &&
          list.findIndex((other) => other[key] === item[key]) !== index
        ) {
          context.addIssue({ code: 'custom', path: [index, key] })
        }
      }
    })

const newItem = z.object({ variantId: id, quantity })

// The customer is a known one, by id, or whoever has the email. A new email
// makes a guest.
export const createOrderBody = z
  .object({
    ...fields,
    customerId: id.optional(),
    email: email.optional(),
    discountCode: z
      .string()
      .trim()
      .toUpperCase()
      .max(30)
      .nullish()
      .transform((value) => (value ? value : null))
      .describe('A promo code, which the API may refuse'),
    marketingConsent: z
      .boolean()
      .default(false)
      .describe('Ticked at the checkout. `false` takes no consent back.'),
    items: z
      .array(newItem)
      .min(1)
      .max(MAX_ORDER_ITEMS)
      .superRefine(once('variantId')),
  })
  .refine(
    (order) => (order.customerId === undefined) !== (order.email === undefined),
    { path: ['customerId'] },
  )

// Only the sent keys change. The items are sent whole: one with its id stays
// at the price it was ordered at, one with a variantId is new, and one that
// is left out is taken out.
export const updateOrderBody = z.object({
  version,
  ...z.object(fields).partial().shape,
  items: z
    .array(
      z
        .object({ id: id.optional(), variantId: id.optional(), quantity })
        .refine(
          (item) => (item.id === undefined) !== (item.variantId === undefined),
          {
            path: ['variantId'],
          },
        ),
    )
    .min(1)
    .max(MAX_ORDER_ITEMS)
    .superRefine(once('id', 'variantId'))
    .optional(),
})

export const statusBody = z.object({
  version,
  status: z.enum(ORDER_STATUSES),
})

// pay takes what is still due, and refund gives back what is owed. There is
// no amount to send.
export const paymentBody = z.object({
  version,
  action: z.enum(['pay', 'refund']),
})

export const returnBody = z.object({
  version,
  items: z
    .array(z.object({ id, quantity }))
    .min(1)
    .max(MAX_ORDER_ITEMS)
    .superRefine(once('id')),
})

export const orderListQuery = <TKey extends string>(
  sortColumns: Record<TKey, Array<SQLiteColumn>>,
) =>
  z.object({
    ...pageQuery,
    sort: sortQuery(sortColumns),
    status: z.enum(ORDER_STATUS_FILTERS).optional(),
    paymentStatus: z.enum(PAYMENT_STATUS_FILTERS).optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    shippingMethodId: z.coerce.number().int().positive().optional(),
    minTotal: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .describe('In cents, included'),
    maxTotal: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .describe('In cents, included'),
    customerId: z.coerce.number().int().positive().optional(),
    discountId: z.coerce.number().int().positive().optional(),
    // Moments, as the client knows where a day starts for the user
    from: z.iso.datetime().optional().describe('A moment, included'),
    to: z.iso.datetime().optional().describe('A moment, not included'),
  })
