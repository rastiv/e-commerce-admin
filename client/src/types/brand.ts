export type Brand = {
  id: number
  name: string
  url?: string
  description?: string
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
}

export type BrandsList = Omit<Brand, 'description'>

export type BrandForm = Omit<Brand, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: number
}
