import type { Audience } from 'shopdesk-shared/audiences'
import type { Color } from 'shopdesk-shared/colors'
import type { CustomerSegment, CustomerType } from 'shopdesk-shared/customers'
import type {
  OrderStatusFilter,
  PaymentMethod,
  PaymentStatus,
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
}

export type OrdersPageSearchType = BaseSearch & {
  // The number, or a part of the name or the email
  q?: string
  status?: OrderStatusFilter
  paymentStatus?: PaymentStatus
  paymentMethod?: PaymentMethod
  shippingMethodId?: number
  // In whole cents, both included
  minTotal?: number
  maxTotal?: number
  // Days as 'YYYY-MM-DD' in the browser's time zone, both included
  from?: string
  to?: string
}
