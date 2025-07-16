export type Customer = {
  id: number
  firstName: string
  lastName: string
  email: string
  password: string
  country: string
  city: string
  address?: string
  phone?: string
  gender?: 'male' | 'female'
  birthDate?: Date
  createdAt: Date
  updatedAt: Date
  isActive: boolean
}

export type CustomersList = Omit<Customer, 'address' | 'phone' | 'password'> & {
  avatarFallback: string
}

export type CustomerForm = Omit<
  Customer,
  'id' | 'password' | 'createdAt' | 'updatedAt'
> & { id?: number }
