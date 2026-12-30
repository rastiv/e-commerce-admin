import type { CountryCode } from '@/lib/countries'

export type Gender = 'male' | 'female'

// A customer of the shop. Customers do not sign in to this app, so they
// have no password here.
export type CustomerAddress = {
  id?: number // none for a new one
  firstName: string
  lastName: string
  phone: string | null
  country: string
  city: string
  postalCode: string | null
  address: string | null
  isDefault: boolean
}

export type Customer = {
  id: number
  firstName: string
  lastName: string
  email: string
  // From the default address, or for a guest from the last order. Empty for a
  // customer with neither.
  country: CountryCode | ''
  city: string
  address: string
  phone: string
  gender?: Gender
  birthDate?: string // 'YYYY-MM-DD'
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
  isActive: boolean
  registeredAt: string | null // null for a guest
  // Only with a single customer, not in the list
  addresses?: Array<CustomerAddress>
}

export type CustomersList = Customer & { avatarFallback: string }

export type CustomerForm = Omit<
  Customer,
  | 'id'
  | 'country'
  | 'address'
  | 'phone'
  | 'createdAt'
  | 'updatedAt'
  | 'registeredAt'
  | 'addresses'
> & {
  // Empty until the user picks one
  country: string
  address?: string
  phone?: string
}
