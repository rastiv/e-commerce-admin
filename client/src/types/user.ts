// A user as the app uses it. The API sends null for an empty address,
// phone or avatar, and fromApiUser() in api/users.ts turns that into '',
// which form inputs need. The API never sends the password or its hash.
export type User = {
  id: number
  firstName: string
  lastName: string
  email: string
  address: string
  phone: string
  role: string
  // Derived from the role by the API
  permissions: Array<string>
  avatar: string
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
  // A demo account, which keeps its email, password, role and status
  isDefault: boolean
  isActive: boolean
}

export type UsersList = Omit<User, 'address' | 'phone' | 'permissions'> & {
  avatarFallback: string
}

// What the forms send. The optional texts may be left out.
type OptionalTexts = Partial<Pick<User, 'address' | 'phone' | 'avatar'>>

export type UserForm = Omit<
  User,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'isDefault'
  // The API derives them from the role
  | 'permissions'
  | keyof OptionalTexts
> &
  OptionalTexts & { id?: number }

export type ProfileForm = Pick<User, 'firstName' | 'lastName' | 'email'> &
  OptionalTexts
