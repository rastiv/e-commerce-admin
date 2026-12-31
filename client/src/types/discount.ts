import type { CustomerSegment } from 'shopdesk-shared/customers'
import type { DiscountStatus, DiscountType } from 'shopdesk-shared/discounts'

// What the form changes
export type DiscountInput = {
  code: string
  description: string | null
  type: DiscountType
  value: number // a whole percent, or an amount in cents
  minTotal: number | null // in cents
  segments: Array<CustomerSegment> // empty for everyone
  // ISO 8601 timestamps. It works from the first up to the second.
  startsAt: string | null
  endsAt: string | null
  maxUses: number | null
  oncePerCustomer: boolean
  isActive: boolean
}

// A promo code
export type Discount = DiscountInput & {
  id: number
  status: DiscountStatus
  usedCount: number
  // What the customers keep of the orders with the code, in cents
  revenue: number
  createdAt: string
  updatedAt: string
}
