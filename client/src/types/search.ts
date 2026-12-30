import type { Audience } from 'shopdesk-shared/audiences'
import type { Color } from 'shopdesk-shared/colors'
import type { OrderStatus, PaymentStatus } from 'shopdesk-shared/orders'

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
  q?: string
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
  status?: OrderStatus
  paymentStatus?: PaymentStatus
  customerId?: number
  // Days as 'YYYY-MM-DD' in the browser's time zone, both included
  from?: string
  to?: string
}
