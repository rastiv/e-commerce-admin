import { createContext, use, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { logout as apiLogout, getCurrentUser, signInAsRole } from '@/api/auth'
import { setUnauthorizedHandler } from '@/lib/api-client'
import { Spinner } from '@/components/common/spinner'
import type { Role } from '@/lib/roles'
import type { User } from '@/types/user'

// Who is signed in. The session lives in an HttpOnly cookie that JavaScript
// cannot read, so on start the app asks the API (GET /api/auth/me), and
// nothing about the session is kept in localStorage.
export type AuthContextType = {
  currentUser: User | null
  // Signs in as the role's demo account. Throws an ApiError when it fails.
  signIn: (role: Role) => Promise<User>
  logout: () => Promise<void>
  // Only hides what the user may not do: the API checks every request
  hasPermission: (permission: string) => boolean
  updateCurrentUser: (user: User) => void
  // From signing in with a role button until the visitor leaves the dashboard,
  // which greets them. Not after a reload.
  isWelcome: boolean
  endWelcome: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export const AuthProvider = ({ children }: React.PropsWithChildren) => {
  const queryClient = useQueryClient()
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [isWelcome, setIsWelcome] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    getCurrentUser()
      .then(setCurrentUser)
      // The API cannot be reached: the landing page says so when a role
      // button is used
      .catch(() => setCurrentUser(null))
      .finally(() => setIsLoading(false))
  }, [])

  // The session ended on the server, for example it expired or an
  // nightly restore removed it. The protected layout then sends the visitor
  // to the landing page.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCurrentUser(null)
      queryClient.clear()
    })
    return () => setUnauthorizedHandler(undefined)
  }, [queryClient])

  const signIn = async (role: Role) => {
    const user = await signInAsRole(role)
    // Nothing cached for a previous user stays visible
    queryClient.clear()
    // Rendered at once, so the router's context has the user before the
    // caller navigates: otherwise the protected layout still sees no user
    // and sends the visitor back to the landing page
    flushSync(() => {
      setCurrentUser(user)
      setIsWelcome(true)
    })
    return user
  }

  const logout = async () => {
    try {
      await apiLogout()
    } finally {
      // Rendered at once, as in signIn, so the router's context has no user
      // when the caller opens the landing page, which sends signed-in
      // visitors to the dashboard
      flushSync(() => setCurrentUser(null))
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
        signIn,
        logout,
        hasPermission,
        updateCurrentUser: setCurrentUser,
        isWelcome,
        endWelcome: () => setIsWelcome(false),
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
