// Who a customer is to the shop, worked out from their orders on each read
// (server/src/customers/stats.ts) and never set by hand. Only the orders the
// customer kept count, not the cancelled or the wholly returned ones.
// Each customer is in one segment, the first of these that fits:
// - no_orders: has kept no order
// - lapsed: the last one is more than LAPSED_DAYS ago
// - vip: has spent at least VIP_SPENT
// - regular: two orders or more
// - new: one order
export const CUSTOMER_SEGMENTS = [
  'no_orders',
  'new',
  'regular',
  'vip',
  'lapsed',
] as const
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number]

// In cents, in the shop's currency
export const VIP_SPENT = 100_000
export const LAPSED_DAYS = 180

// A guest ordered without an account and is recognised by the email
export const CUSTOMER_TYPES = ['registered', 'guest'] as const
export type CustomerType = (typeof CUSTOMER_TYPES)[number]

export const MAX_ADDRESSES = 10
