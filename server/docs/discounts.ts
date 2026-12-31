import * as z from 'zod'
import { CUSTOMER_SEGMENTS } from 'shopdesk-shared/customers'
import { DISCOUNT_STATUSES, DISCOUNT_TYPES } from 'shopdesk-shared/discounts'
import { createDiscountBody, updateDiscountBody } from '../src/discounts/fields'
import { listQuery } from '../src/routes/discounts'
import { cents, id, listOf, moment } from './schemas'
import type { RouteDocs } from './route'

const discount = z
  .strictObject({
    id,
    code: z.string().describe('In upper case'),
    description: z.string().nullable(),
    type: z.enum(DISCOUNT_TYPES),
    value: z.number().int().describe('Percent, or cents for an `amount`'),
    minTotal: cents
      .nullable()
      .describe('The least that the items must cost, before the discount'),
    segments: z
      .array(z.enum(CUSTOMER_SEGMENTS))
      .describe('Who may use it. Empty for everyone.'),
    startsAt: moment.nullable(),
    endsAt: moment.nullable().describe('The first moment it no longer works'),
    maxUses: z.number().int().nullable(),
    oncePerCustomer: z.boolean(),
    isActive: z.boolean(),
    status: z
      .enum(DISCOUNT_STATUSES)
      .describe('Worked out now, the first that fits in this order'),
    usedCount: z.number().int().describe('Without the cancelled orders'),
    revenue: cents.describe(
      'What the customers keep of the orders with it, only in the shop’s currency',
    ),
    createdAt: moment,
    updatedAt: moment,
  })
  .meta({ id: 'Discount' })

const tag = 'Discounts'
const answer = z.strictObject({ discount })

export const discountDocs: RouteDocs = {
  'GET /api/discounts': {
    tag,
    summary: 'List discounts',
    description:
      'Promo codes, which take money off the items of an order. `q` searches the code and the description.',
    query: listQuery,
    status: 200,
    response: listOf(discount),
  },
  'GET /api/discounts/:id': {
    tag,
    summary: 'Get a discount',
    status: 200,
    response: answer,
  },
  'POST /api/discounts': {
    tag,
    summary: 'Add a discount',
    description:
      'The code is 3 to 30 Latin letters, digits, `-` and `_`, starts with a letter or a digit, and is unique, whatever its case. A `percent` is from 1 to 100. The end must be after the start.',
    body: createDiscountBody,
    example: {
      code: 'SPRING15',
      description: 'Spring campaign',
      type: 'percent',
      value: 15,
      minTotal: 5000,
      maxUses: 100,
      oncePerCustomer: true,
    },
    status: 201,
    response: answer,
    errors: ['code_taken'],
  },
  'PATCH /api/discounts/:id': {
    tag,
    summary: 'Edit a discount',
    description:
      'Only the sent fields change, by the same rules as for a new one. `maxUses` cannot go below the uses it has. The orders that used the code keep its old terms.',
    body: updateDiscountBody,
    exampleId: 1,
    example: { isActive: false },
    status: 200,
    response: answer,
    errors: ['code_taken'],
  },
  'DELETE /api/discounts/:id': {
    tag,
    summary: 'Delete a discount',
    description:
      'Only one that no order has, not even a cancelled one. Switch the others off instead.',
    status: 204,
    errors: ['has_orders'],
  },
}
