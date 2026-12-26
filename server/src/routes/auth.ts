import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { getDb } from '../db'
import { users } from '../db/schema'
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from '../auth/cookie'
import { requireAuth } from '../auth/middleware'
import {
  UNKNOWN_USER_HASH,
  hashPassword,
  verifyPassword,
} from '../auth/password'
import { createSession, deleteSession } from '../auth/session'
import { toAuthUser } from '../auth/user'
import type { Context } from 'hono'
import type { AppEnv } from '../types'

// Longer values are refused before hashing: no real email or password is
// this long
const MAX_EMAIL_LENGTH = 254
const MAX_PASSWORD_LENGTH = 1024

const readCredentials = async (c: Context) => {
  const body: unknown = await c.req.json().catch(() => null)
  if (typeof body !== 'object' || body === null) return null

  const { email, password } = body as Record<string, unknown>
  if (typeof email !== 'string' || typeof password !== 'string') return null

  // Emails are stored in lower case (see src/db/schema.ts)
  const normalizedEmail = email.trim().toLowerCase()
  if (
    !normalizedEmail ||
    !password ||
    normalizedEmail.length > MAX_EMAIL_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return null
  }
  return { email: normalizedEmail, password }
}

export const auth = new Hono<AppEnv>()

auth.post('/login', async (c) => {
  const credentials = await readCredentials(c)
  if (!credentials) return c.json({ error: 'invalid_request' }, 400)

  const db = getDb(c.env.DB)
  const user = await db
    .select()
    .from(users)
    .where(eq(users.email, credentials.email))
    .get()

  // An unknown email gets the same check, the same time and the same answer
  // as a wrong password
  const check = await verifyPassword(
    credentials.password,
    user?.passwordHash ?? UNKNOWN_USER_HASH,
  )
  if (!user || !check.valid) {
    return c.json({ error: 'invalid_credentials' }, 401)
  }
  // Told only to someone who knows the password
  if (!user.isActive) return c.json({ error: 'account_inactive' }, 403)

  if (check.needsRehash) {
    await db
      .update(users)
      // updatedAt is kept: the user's data has not changed
      .set({
        passwordHash: await hashPassword(credentials.password),
        updatedAt: user.updatedAt,
      })
      .where(eq(users.id, user.id))
  }

  setSessionCookie(c, await createSession(db, user.id))
  return c.json({ user: toAuthUser(user) })
})

// Works without a session too, so the client can always call it
auth.post('/logout', async (c) => {
  const token = readSessionCookie(c)
  if (token) await deleteSession(getDb(c.env.DB), token)
  clearSessionCookie(c)
  return c.body(null, 204)
})

auth.get('/me', requireAuth, (c) => c.json({ user: c.get('user') }))
