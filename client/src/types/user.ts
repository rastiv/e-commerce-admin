export type User = {
  id: number
  firstName: string
  lastName: string
  email: string
  address?: string
  phone?: string
  password: string
  role: string
  permissions: Array<string>
  avatar?: string
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
  isDefault: boolean
  isActive: boolean
}

export type UsersList = Omit<
  User,
  'address' | 'phone' | 'password' | 'permissions'
> & { avatarFallback: string }

export type UserForm = Omit<
  User,
  'id' | 'password' | 'createdAt' | 'updatedAt' | 'isDefault'
> & { id?: number }

export type ProfileForm = Pick<
  User,
  'firstName' | 'lastName' | 'email' | 'address' | 'phone' | 'avatar'
> & { id?: number }
