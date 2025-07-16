import { createContext, use, useState } from 'react'
import type { Auth } from '@/types/auth'
import type { User } from '@/types/user'

export type AuthContextType = {
  currentUser: User | null
  accessToken: string | null
  login: (authData: Auth) => void
  logout: () => void
  hasPermission: (permission: string) => boolean
  checkCredential: () => boolean
  updateCurrentUser: (user: User) => void
}

export const keyCurrentUser = 'currentUser'
export const keyAccessToken = 'accessToken'

const AuthContext = createContext<AuthContextType | null>(null)

export const AuthProvider = ({ children }: React.PropsWithChildren) => {
  const [currentUser, setUser] = useState<User | null>(() => {
    const currentUserData = localStorage.getItem(keyCurrentUser)
    return currentUserData ? JSON.parse(currentUserData) : null
  })
  const [accessToken, setAccessToken] = useState<string | null>(() => {
    return localStorage.getItem(keyAccessToken) ?? null
  })

  const login = (authData: Auth) => {
    setUser(authData.user)
    setAccessToken(authData.accessToken)
    // !!! access token should not to be stored into localStorage
    // I do it because json-server-auth does not support refresh token
    localStorage.setItem(keyCurrentUser, JSON.stringify(authData.user) || '')
    localStorage.setItem(keyAccessToken, authData.accessToken || '')
  }

  const logout = () => {
    setUser(null)
    setAccessToken(null)
    localStorage.removeItem(keyCurrentUser)
    localStorage.removeItem(keyAccessToken)
  }

  const hasPermission = (permission: string) => {
    return currentUser?.permissions.includes(permission) || false
  }

  const checkCredential = () =>
    Boolean(
      localStorage.getItem(keyAccessToken) &&
        localStorage.getItem(keyCurrentUser),
    )

  const updateCurrentUser = (user: User) => {
    setUser(user)
    localStorage.setItem(keyCurrentUser, JSON.stringify(user) || '')
  }

  return (
    <AuthContext
      value={{
        currentUser,
        accessToken,
        login,
        logout,
        hasPermission,
        checkCredential,
        updateCurrentUser,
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
