import axios from 'axios'
import type { Auth } from '@/types/auth'

const API_URL = import.meta.env.VITE_API_URL

export const login = async (
  email: string,
  password: string,
): Promise<Auth | null> => {
  try {
    const response = await axios.post<Auth>(
      `${API_URL}/login`,
      { email, password },
      {
        headers: {
          'Content-Type': 'application/json',
        },
      },
    )
    return response.data
  } catch (error) {
    return null
  }
}
