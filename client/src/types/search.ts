import type { Audience } from 'shopdesk-shared/audiences'
import type { Color } from 'shopdesk-shared/colors'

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
