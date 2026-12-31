import * as z from 'zod'
import { CUSTOMER_SEGMENTS } from 'shopdesk-shared/customers'
import {
  DISCOUNT_CODE,
  DISCOUNT_STATUSES,
  DISCOUNT_TYPES,
} from 'shopdesk-shared/discounts'
import { cents, optionalText } from '../lib/fields'
import { pageQuery, sortQuery } from '../lib/list'
import type { DiscountRow } from '../db/schema'

// The rules for discounts that the API accepts. Unknown keys are dropped,
// so usedCount cannot be set.

// In the format of the column, so that text compares in time order
const moment = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value).toISOString())
  .nullable()

const fields = {
  code: z.string().trim().toUpperCase().regex(DISCOUNT_CODE),
  description: optionalText,
  type: z.enum(DISCOUNT_TYPES),
  value: cents.min(1).describe('Percent, or cents for an `amount`'),
  minTotal: cents
    .min(1)
    .nullable()
    .describe('The least that the items must cost, in cents'),
  segments: z
    .array(z.enum(CUSTOMER_SEGMENTS))
    .transform((segments) => [...new Set(segments)])
    .describe('Who may use it. Empty for everyone.'),
  startsAt: moment.describe('A moment, included'),
  endsAt: moment.describe('A moment, not included'),
  maxUses: z.number().int().min(1).max(1_000_000).nullable(),
  oncePerCustomer: z.boolean(),
  isActive: z.boolean(),
}

export const createDiscountBody = z.object({
  ...fields,
  minTotal: fields.minTotal.default(null),
  segments: fields.segments.default([]),
  startsAt: fields.startsAt.default(null),
  endsAt: fields.endsAt.default(null),
  maxUses: fields.maxUses.default(null),
  oncePerCustomer: fields.oncePerCustomer.default(false),
  isActive: fields.isActive.default(true),
})

export const updateDiscountBody = z.object(fields).partial()

// The rules over more than one field, for a discount as it would be saved,
// as a change may send only one of them
export const wrongDiscountFields = ({
  type,
  value,
  startsAt,
  endsAt,
  maxUses,
  usedCount,
}: Pick<
  DiscountRow,
  'type' | 'value' | 'startsAt' | 'endsAt' | 'maxUses' | 'usedCount'
>) => [
  ...(type === 'percent' && value > 100 ? ['value'] : []),
  ...(startsAt !== null && endsAt !== null && endsAt <= startsAt
    ? ['endsAt']
    : []),
  // To stop a discount, it is switched off
  ...(maxUses !== null && maxUses < usedCount ? ['maxUses'] : []),
]

export const discountListQuery = <TKey extends string>(
  sortColumns: Record<TKey, unknown>,
) =>
  z.object({
    ...pageQuery,
    sort: sortQuery(sortColumns),
    status: z.enum(DISCOUNT_STATUSES).optional(),
  })
