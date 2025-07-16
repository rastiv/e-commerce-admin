export type Brand = {
  id: number
  name: string
  url?: string
  description?: string
  createdAt: Date
  updatedAt: Date
}

export type BrandsList = Omit<Brand, 'description'>

export type BrandForm = Omit<Brand, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: number
}
