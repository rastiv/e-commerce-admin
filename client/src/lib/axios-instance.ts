import axios from 'axios'

// JSON Server, for the customers and brands until they move to the new API
// (lib/api-client.ts). Its routes are open, as the app now signs in through
// the new API (see legacy-server/routes.json).
const API_URL = import.meta.env.VITE_API_URL

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export default axiosInstance
