import type { Audience } from 'shopdesk-shared/audiences'
import type { Color } from 'shopdesk-shared/colors'
import type { CustomerSegment, CustomerType } from 'shopdesk-shared/customers'
import type { DiscountStatus } from 'shopdesk-shared/discounts'
import type {
  OrderStatusFilter,
  PaymentEvent,
  PaymentMethod,
  PaymentStatusFilter,
} from 'shopdesk-shared/orders'

type BaseSearch = {
  _page?: number
  _limit?: number
  _sort?: string
  _order?: 'asc' | 'desc'
}

export type UsersPageSearchType = BaseSearch & {
  q?: string
  role?: string
}

export type CustomersPageSearchType = BaseSearch & {
  // A part of the name, the email or the city
  q?: string
  segment?: CustomerSegment
  type?: CustomerType
  marketingConsent?: boolean
  gender?: 'male' | 'female'
}

export type BrandsPageSearchType = BaseSearch & {
  q?: string
}

export type ProductsPageSearchType = BaseSearch & {
  q?: string
  // A main category or a subcategory
  categoryId?: number
  brandId?: number
  audience?: Audience
  color?: Color
  inStock?: boolean
  // About to run out, or already sold out
  lowStock?: boolean
  // In cents, both included
  minPrice?: number
  maxPrice?: number
}

export type DiscountsPageSearchType = BaseSearch & {
  // A part of the code or the description
  q?: string
  status?: DiscountStatus
}

export type OrdersPageSearchType = BaseSearch & {
  // The number, or a part of the name or the email
  q?: string
  status?: OrderStatusFilter
  paymentStatus?: PaymentStatusFilter
  paymentMethod?: PaymentMethod
  shippingMethodId?: number
  discountId?: number
  // In whole cents, both included
  minTotal?: number
  maxTotal?: number
  // Days as 'YYYY-MM-DD' in the browser's time zone, both included
  from?: string
  to?: string
}

export type PaymentsPageSearchType = BaseSearch & {
  // The number of the order, or a part of the customer's name or email
  q?: string
  type?: PaymentEvent
  paymentMethod?: PaymentMethod
  // Days as 'YYYY-MM-DD' in the browser's time zone, both included
  from?: string
  to?: string
}
