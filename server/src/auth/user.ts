import { permissionsFor } from 'e-commerce-shared/roles'
import type { UserRow } from '../db/schema'

// What the API sends about a user, in every response that has one. Fields are listed one by one, so the
// password hash, or a column added later, is never sent by accident.
// Permissions are derived from the role here, never stored.
export const toApiUser = (user: UserRow) => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  address: user.address,
  phone: user.phone,
  role: user.role,
  avatar: user.avatar,
  isActive: user.isActive,
  isDefault: user.isDefault,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  permissions: permissionsFor(user.role),
})

export type ApiUser = ReturnType<typeof toApiUser>
