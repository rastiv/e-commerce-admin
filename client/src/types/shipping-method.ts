export type ShippingMethod = {
  id: number
  // In the language asked for, or else in the default one
  name: string
  description: string | null
  // In cents
  price: number
  // An order of at least this total ships free, null for never
  freeFrom: number | null
  isActive: boolean
  translations: Record<string, { name: string; description: string | null }>
  createdAt: string
  updatedAt: string
}

export type ShippingMethodBody = {
  price: number
  freeFrom: number | null
  translations: Record<
    string,
    { name: string; description: string | null } | null
  >
}
