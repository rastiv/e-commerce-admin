import { ApiError, apiClient } from '@/lib/api-client'
import { fromApiUser } from './users'
import type { ApiUser } from './users'
import type { User } from '@/types/user'

// Sets the session cookie. Throws an ApiError with 'invalid_credentials' or
// 'account_inactive' when it does not sign in.
export const login = async (email: string, password: string): Promise<User> => {
  const { data } = await apiClient.post<{ user: ApiUser }>('/auth/login', {
    email,
    password,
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
