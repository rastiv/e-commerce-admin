import type { CustomerSegment } from 'shopdesk-shared/customers'
import type { CountryCode } from '@/lib/countries'

export type Gender = 'male' | 'female'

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

// A customer of the shop. Customers do not sign in to this app, so they
// have no password here.
export type Customer = {
  id: number
  firstName: string
  lastName: string
  email: string
  phone: string
  gender?: Gender
  birthDate?: string // 'YYYY-MM-DD'
  isActive: boolean
  registeredAt: string | null // null for a guest
  // When the customer agreed to get advertising, or null
  marketingConsentAt: string | null
  // From the default address, or for a guest from the last order. Empty for a
  // customer with neither.
  country: CountryCode | ''
  city: string
  // Worked out by the API from the orders the customer kept, in cents
  segment: CustomerSegment
  orderCount: number
  spent: number
  averageOrder: number
  lastOrderAt: string | null
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
}

export type CustomerWithAddresses = Customer & {
  addresses: Array<CustomerAddress>
}

export type CustomerDetails = Pick<
  Customer,
  'firstName' | 'lastName' | 'email' | 'gender' | 'birthDate' | 'isActive'
> & { phone?: string }

// A new customer, with the first address if one is filled in
export type NewCustomer = CustomerDetails & {
  country: string
  city: string
  address?: string
}
