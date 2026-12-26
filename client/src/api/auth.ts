import { ApiError, apiClient } from '@/lib/api-client'
import { fromApiUser } from './users'
import type { ApiUser } from './users'
import type { Role } from '@/lib/roles'
import type { User } from '@/types/user'

// Signs in as the demo account of the role and sets the session cookie.
// The demo has no login form: the landing page has one button per role.
export const signInAsRole = async (role: Role): Promise<User> => {
  const { data } = await apiClient.post<{ user: ApiUser }>('/auth/demo', {
    role,
  })
  return fromApiUser(data.user)
}

export const logout = async (): Promise<void> => {
  await apiClient.post('/auth/logout')
}

// The signed-in user, or null when there is no session
export const getCurrentUser = async (): Promise<User | null> => {
  try {
    const { data } = await apiClient.get<{ user: ApiUser }>('/auth/me')
    return fromApiUser(data.user)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}
