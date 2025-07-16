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
