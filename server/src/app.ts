import { Hono } from 'hono'
import { csrf } from 'hono/csrf'
import { HTTPException } from 'hono/http-exception'
import { count } from 'drizzle-orm'
import { getDb } from './db'
import { users } from './db/schema'
import { rateLimit } from './lib/rate-limit'
import { auth } from './routes/auth'
import { brandsRoutes } from './routes/brands'
import { imagesRoutes } from './routes/images'
import { dashboardRoutes } from './routes/dashboard'
import { discountsRoutes } from './routes/discounts'
import { categoriesRoutes } from './routes/categories'
import { languagesRoutes } from './routes/languages'
import { customersRoutes } from './routes/customers'
import { ordersRoutes } from './routes/orders'
import { paymentsRoutes } from './routes/payments'
import { productsRoutes } from './routes/products'
import { profileRoutes } from './routes/profile'
import { settingsRoutes } from './routes/settings'
import { shippingMethodsRoutes } from './routes/shipping-methods'
import { usersRoutes } from './routes/users'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { AppEnv } from './types'

// The API. src/index.ts serves it as the Worker's fetch handler. Tests
// import it from here to list its routes.
export const app = new Hono<AppEnv>().basePath('/api')

// Refuses a form post from another site, the one kind of request that a
// browser sends cross-site with cookies and without asking first. The
// session cookie is SameSite=Lax as well. Other site's JSON requests are
// stopped by the browser, as the API sends no CORS headers.
//
// A body-less POST, such as logout, counts as a form post too. It passes
// with `Sec-Fetch-Site: same-origin`, which browsers send, or with an Origin
// that matches the request URL. Behind the Vite proxy the Worker sees
// localhost:8787 while Origin says localhost:3000, so in development only
// Sec-Fetch-Site lets it through.
app.use(csrf())

// Before the session is read, so a refused request costs no database query
app.use(rateLimit)

// Shows that the Worker runs and that the database has its migrations
app.get('/health', async (c) => {
  const db = getDb(c.env.DB)
  await db.select({ value: count() }).from(users)
  return c.json({ status: 'ok' })
})

app.route('/auth', auth)
app.route('/brands', brandsRoutes)
app.route('/categories', categoriesRoutes)
app.route('/images', imagesRoutes)
app.route('/languages', languagesRoutes)
app.route('/customers', customersRoutes)
app.route('/dashboard', dashboardRoutes)
app.route('/discounts', discountsRoutes)
app.route('/orders', ordersRoutes)
app.route('/payments', paymentsRoutes)
app.route('/products', productsRoutes)
app.route('/profile', profileRoutes)
app.route('/settings', settingsRoutes)
app.route('/shipping-methods', shippingMethodsRoutes)
app.route('/users', usersRoutes)

// Errors are JSON with a short code, never an HTML page or a stack trace
const errorCodes: Partial<Record<ContentfulStatusCode, string>> = {
  400: 'invalid_request',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  413: 'payload_too_large',
}

app.notFound((c) => c.json({ error: 'not_found' }, 404))

app.onError((error, c) => {
  // Thrown by Hono's middleware, such as csrf(), with a status to keep
  if (error instanceof HTTPException) {
    const { status } = error
    return c.json({ error: errorCodes[status] ?? 'request_failed' }, status)
  }
  console.error(error)
  return c.json({ error: 'internal_error' }, 500)
})
