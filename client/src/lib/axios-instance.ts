import axios from 'axios'

// JSON Server. Since the brands moved to the new API (lib/api-client.ts),
// only the unused placeholder in api/products.ts imports it. Both go when
// legacy-server/ is removed.
const API_URL = import.meta.env.VITE_API_URL

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export default axiosInstance
