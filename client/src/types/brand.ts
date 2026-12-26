export type Brand = {
  id: number
  name: string
  url: string
  description: string
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
}

export type BrandsList = Brand

export type BrandForm = {
  name: string
  url?: string
  description?: string
}
