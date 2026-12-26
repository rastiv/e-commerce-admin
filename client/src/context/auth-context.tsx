import { createContext, use, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  login as apiLogin,
  logout as apiLogout,
  getCurrentUser,
} from '@/api/auth'
import { setUnauthorizedHandler } from '@/lib/api-client'
import { Spinner } from '@/components/common/spinner'
import type { User } from '@/types/user'

// Who is signed in. The session lives in an HttpOnly cookie that JavaScript
// cannot read, so on start the app asks the API (GET /api/auth/me), and
// nothing about the session is kept in localStorage.
export type AuthContextType = {
  currentUser: User | null
  // Throws an ApiError, such as 'invalid_credentials', when it fails
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  // Only hides what the user may not do: the API checks every request
  hasPermission: (permission: string) => boolean
  updateCurrentUser: (user: User) => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export const AuthProvider = ({ children }: React.PropsWithChildren) => {
  const queryClient = useQueryClient()
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    getCurrentUser()
      .then(setCurrentUser)
      // The API cannot be reached: show the login page, which says so
      .catch(() => setCurrentUser(null))
      .finally(() => setIsLoading(false))
  }, [])

  // The session ended on the server, for example it expired or an
  // administrator deactivated the user. The protected layout then sends the
  // user to the login page.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCurrentUser(null)
      queryClient.clear()
    })
    return () => setUnauthorizedHandler(undefined)
  }, [queryClient])

  const login = async (email: string, password: string) => {
    const user = await apiLogin(email, password)
    // Nothing cached for a previous user stays visible
    queryClient.clear()
    setCurrentUser(user)
    return user
  }

  const logout = async () => {
    try {
      await apiLogout()
    } finally {
      setCurrentUser(null)
      queryClient.clear()
    }
  }

  const hasPermission = (permission: string) =>
    currentUser?.permissions.includes(permission) ?? false

  if (isLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Spinner />
      </div>
    )
  }

  return (
    <AuthContext
      value={{
        currentUser,
        login,
        logout,
        hasPermission,
        updateCurrentUser: setCurrentUser,
      }}
    >
      {children}
    </AuthContext>
  )
}

export const useAuth = () => {
  const context = use(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
