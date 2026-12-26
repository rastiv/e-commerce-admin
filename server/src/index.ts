import { Hono } from 'hono'
import { count } from 'drizzle-orm'
import { getDb } from './db'
import { users } from './db/schema'

// Env, with the DB binding, is generated from wrangler.jsonc by
// `npm run types`
const app = new Hono<{ Bindings: Env }>().basePath('/api')

// Shows that the Worker runs and that the database has its migrations
app.get('/health', async (c) => {
  const db = getDb(c.env.DB)
  await db.select({ value: count() }).from(users)
  return c.json({ status: 'ok' })
})

// Errors are JSON with a short code, never an HTML page or a stack trace
app.notFound((c) => c.json({ error: 'not_found' }, 404))

app.onError((error, c) => {
  console.error(error)
  return c.json({ error: 'internal_error' }, 500)
})

export default app
