import axios, { isAxiosError } from 'axios'

// The new API, on the same origin as the app: in development the Vite dev
// server proxies /api to the Worker. The browser sends the session cookie
// with every request on its own, so nothing about the session is kept in
// JavaScript.
export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 20000,
})

// An error from the API, with the code it sent, such as 'email_taken'.
// useApiErrorMessage() turns the code into a message in the active
// language. 'network' means that no answer came.
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
    // How many items the error is about, for the codes that send one, such
    // as has_translations
    readonly count?: number,
    // Which fields of the request it is about, such as 'variants.1.sku' for
    // sku_taken
    readonly fields: Array<string> = [],
  ) {
    super(code)
    this.name = 'ApiError'
  }
}

let onUnauthorized: (() => void) | undefined

// The auth context registers this, to sign the user out in the app when the
// session has ended on the server
export const setUnauthorizedHandler = (handler: (() => void) | undefined) => {
  onUnauthorized = handler
}

// Asking who is signed in, or signing in, answers 401 as a normal outcome
const expects401 = (url = '') => url.startsWith('/auth/')

// The API answers errors with { error: '<code>' }. Anything else, such as
// the Vite proxy's empty answer while the Worker is down, has no code.
const codeIn = (data: unknown) =>
  typeof data === 'object' &&
  data !== null &&
  'error' in data &&
  typeof data.error === 'string'
    ? data.error
    : undefined

const countIn = (data: unknown) =>
  typeof data === 'object' &&
  data !== null &&
  'count' in data &&
  typeof data.count === 'number'
    ? data.count
    : undefined

const fieldsIn = (data: unknown) =>
  typeof data === 'object' &&
  data !== null &&
  'fields' in data &&
  Array.isArray(data.fields)
    ? data.fields.filter((field) => typeof field === 'string')
    : []

apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (!isAxiosError(error)) return Promise.reject(error)

  const status = error.response?.status
  if (status === 401 && !expects401(error.config?.url)) onUnauthorized?.()

  const code = error.response
    ? (codeIn(error.response.data) ?? 'unknown')
    : 'network'
  return Promise.reject(
    new ApiError(
      code,
      status,
      countIn(error.response?.data),
      fieldsIn(error.response?.data),
    ),
  )
})
