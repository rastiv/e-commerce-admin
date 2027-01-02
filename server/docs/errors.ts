import * as z from 'zod'
import { DISCOUNT_REFUSALS } from 'shopdesk-shared/discounts'

const count = z.number().int().describe('How many of them there are')
const fields = z
  .array(z.string())
  .describe('The paths of the failing fields, such as items.0.quantity')

// Every code that a documented route refuses with: its status, what it means,
// and what comes with it. The strings are stable, and the client translates
// them.
export const ERRORS = {
  invalid_request: {
    status: 400,
    text: 'The request breaks a rule. Without `fields`, the body is not JSON.',
    extra: { fields: fields.optional() },
  },
  unauthorized: { status: 401, text: 'No one is signed in.' },
  forbidden: {
    status: 403,
    text: 'The role lacks the permission, or another site sent the request.',
  },
  not_found: { status: 404, text: 'There is no such item.' },

  too_many_requests: {
    status: 429,
    text: 'Too many requests from this address. Try again in a minute.',
  },

  demo_account: {
    status: 403,
    text: 'A demo account keeps its email, role and status, and cannot be deleted.',
  },
  own_account: {
    status: 403,
    text: 'No one can delete their own account, or change its role or status.',
  },

  name_taken: { status: 409, text: 'Another one has this name.' },
  has_products: {
    status: 409,
    text: 'Products use it, so it cannot be deleted, and a category cannot change its level.',
    extra: { count },
  },
  has_children: {
    status: 409,
    text: 'It has subcategories, so it can be neither deleted nor put under another category.',
  },
  sku_taken: {
    status: 409,
    text: 'Another product has the SKU. `fields` names the variants.',
    extra: { fields },
  },
  payload_too_large: { status: 413, text: 'The file is over 2 MB.' },
  unsupported_image: {
    status: 415,
    text: 'The file is not a JPEG, PNG or WebP image.',
  },
  upload_limit: {
    status: 429,
    text: 'The uploads for today are used up, for all visitors together.',
  },

  code_taken: { status: 409, text: 'Another one has this code.' },
  default_language: {
    status: 409,
    text: 'The default language can be neither deactivated nor deleted.',
  },
  has_translations: {
    status: 409,
    text: 'There are translations in the language, so it cannot be deleted.',
    extra: { count },
  },
  missing_translations: {
    status: 409,
    text: 'Not everything is translated into the language, so it cannot be the default.',
    extra: { count },
  },

  email_taken: { status: 409, text: 'Another one has this email.' },
  has_orders: {
    status: 409,
    text: 'There are orders with it, so it cannot be deleted.',
    extra: { count },
  },
  export_limit: {
    status: 409,
    text: 'Too many payments match. Choose a shorter period.',
    extra: { count: z.number().int().describe('The most that one file takes') },
  },

  method_limit: { status: 409, text: 'There are too many of them already.' },

  out_of_stock: {
    status: 409,
    text: 'There are not enough pieces. `fields` names the items, where known.',
    extra: { fields: fields.optional() },
  },
  discount_refused: {
    status: 409,
    text: 'The promo code cannot be used for this order.',
    extra: { reason: z.enum(DISCOUNT_REFUSALS) },
  },
  order_changed: {
    status: 409,
    text: 'The order has a newer version. Load it again.',
  },
  order_locked: {
    status: 409,
    text: 'The order is no longer new, so only its note can change.',
  },
  order_not_cancelled: {
    status: 409,
    text: 'Only a cancelled order can be deleted.',
  },
  has_payments: {
    status: 409,
    text: 'Money was paid for the order, so it stays in the journal.',
  },
  status_not_allowed: {
    status: 409,
    text: 'The order cannot go from its status to that one.',
  },
  return_expired: { status: 409, text: 'The time for a return is over.' },
  nothing_due: {
    status: 409,
    text: 'There is nothing to pay, or nothing to refund.',
  },
} satisfies Record<
  string,
  { status: number; text: string; extra?: z.ZodRawShape }
>

export type ErrorCode = keyof typeof ERRORS

export const errorSchema = (code: ErrorCode) => {
  const error = ERRORS[code]
  return z.strictObject({
    error: z.literal(code),
    ...('extra' in error ? error.extra : {}),
  })
}
