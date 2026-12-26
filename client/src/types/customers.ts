import type { CountryCode } from '@/lib/countries'

export type Gender = 'male' | 'female'

// A customer of the shop. Customers do not sign in to this app, so they
// have no password here.
export type Customer = {
  id: number
  firstName: string
  lastName: string
  email: string
  country: CountryCode
  city: string
  address: string
  phone: string
  gender?: Gender
  birthDate?: string // 'YYYY-MM-DD'
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
  isActive: boolean
}

export type CustomersList = Customer & { avatarFallback: string }

export type CustomerForm = Omit<
  Customer,
  'id' | 'country' | 'address' | 'phone' | 'createdAt' | 'updatedAt'
> & {
  // Empty until the user picks one; the form requires it
  country: string
  address?: string
  phone?: string
}
