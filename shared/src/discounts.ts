import type { CustomerSegment } from './customers'

// Promo codes. A customer enters the code with an order, and it takes money
// off the items, never off the shipping or the payment fee.

export const DISCOUNT_TYPES = ['percent', 'amount'] as const
export type DiscountType = (typeof DISCOUNT_TYPES)[number]

// Stored in upper case, so summer10 and SUMMER10 are one code
export const DISCOUNT_CODE = /^[A-Z0-9][A-Z0-9_-]{2,29}$/

// value is a whole percent from 1 to 100, or an amount in cents
export type DiscountValue = { type: DiscountType; value: number }

// In cents. Never more than the items cost.
export const discountOn = (
  itemsTotal: number,
  { type, value }: DiscountValue,
) =>
  Math.min(
    itemsTotal,
    type === 'percent' ? Math.round((itemsTotal * value) / 100) : value,
  )

// What the returned items cost the customer: their price less their share of
// the discount. Worked out from all that is returned so far and not item by
// item, so the cents always add up to the whole order.
export const returnedTotalOf = (
  { itemsTotal, discountTotal }: { itemsTotal: number; discountTotal: number },
  items: Array<{ price: number; returnedQuantity: number }>,
) => {
  const returned = items.reduce(
    (sum, item) => sum + item.price * item.returnedQuantity,
    0,
  )
  return itemsTotal === 0
    ? 0
    : returned - Math.round((discountTotal * returned) / itemsTotal)
}

// Where a discount is now, worked out and not stored, as it changes with
// time. The first that fits, in this order.
export const DISCOUNT_STATUSES = [
  'inactive',
  'expired',
  'used_up',
  'scheduled',
  'active',
] as const
export type DiscountStatus = (typeof DISCOUNT_STATUSES)[number]

export type DiscountTerms = {
  isActive: boolean
  // Moments, as ISO 8601 text. It works from the first up to the second.
  startsAt: string | null
  endsAt: string | null
  maxUses: number | null
  usedCount: number
}

export const discountStatus = (
  { isActive, startsAt, endsAt, maxUses, usedCount }: DiscountTerms,
  now = new Date().toISOString(),
): DiscountStatus => {
  if (!isActive) return 'inactive'
  if (endsAt !== null && endsAt <= now) return 'expired'
  if (maxUses !== null && usedCount >= maxUses) return 'used_up'
  if (startsAt !== null && startsAt > now) return 'scheduled'
  return 'active'
}

// Why an order cannot use a code
export const DISCOUNT_REFUSALS = [
  // Not a code of the shop, or switched off
  'unknown',
  'scheduled',
  'expired',
  'used_up',
  // The items cost less than the discount asks for
  'min_total',
  // The customer is in none of its segments
  'segment',
  'already_used',
] as const
export type DiscountRefusal = (typeof DISCOUNT_REFUSALS)[number]

export type DiscountRules = DiscountTerms & {
  // The least that the items must cost, in cents
  minTotal: number | null
  // Empty for every customer
  segments: ReadonlyArray<CustomerSegment>
  oncePerCustomer: boolean
}

// The segment is the one the customer is in before the order, so no_orders
// means a first order
export const discountRefusal = (
  discount: DiscountRules,
  order: { itemsTotal: number; segment: CustomerSegment; hasUsedIt: boolean },
  now?: string,
): DiscountRefusal | null => {
  const status = discountStatus(discount, now)
  if (status === 'inactive') return 'unknown'
  if (status !== 'active') return status
  if (discount.segments.length && !discount.segments.includes(order.segment)) {
    return 'segment'
  }
  if (discount.oncePerCustomer && order.hasUsedIt) return 'already_used'
  if (discount.minTotal !== null && order.itemsTotal < discount.minTotal) {
    return 'min_total'
  }
  return null
}
