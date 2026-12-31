import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useAuth } from '@/context/auth-context'

// Ends the session and opens the landing page, with its role buttons
export function useChangeRole() {
  const [isLoading, setIsLoading] = useState(false)
  const { logout } = useAuth()
  const navigate = useNavigate()

  const changeRole = async () => {
    setIsLoading(true)
    await logout()
    setIsLoading(false)
    navigate({ to: '/' })
  }

  return { changeRole, isLoading }
}
