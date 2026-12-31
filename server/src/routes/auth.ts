import { Hono } from 'hono'
import * as z from 'zod'
import { and, asc, eq } from 'drizzle-orm'
import { ROLE_IDS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { users } from '../db/schema'
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from '../auth/cookie'
import { requireAuth } from '../auth/middleware'
import { createSession, deleteSession } from '../auth/session'
import { toApiUser } from '../auth/user'
import { notFound } from '../lib/responses'
import { readJson } from '../lib/validation'
import type { AppEnv } from '../types'

// The demo has no login form. The landing page offers one button per role,
// and each signs the visitor in as that role's demo account (isDefault).
// The session is a real one, in the same cookie, so the API checks every
// request against the role, as it would after a password login.
export const demoBody = z.object({ role: z.enum(ROLE_IDS) })

export const auth = new Hono<AppEnv>()

auth.post('/demo', async (c) => {
  const body = await readJson(c, demoBody)
  if (body.response) return body.response

  const db = getDb(c.env.DB)
  const user = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.role, body.data.role),
        eq(users.isDefault, true),
        eq(users.isActive, true),
      ),
    )
    .orderBy(asc(users.id))
    .get()
  // The seed has one for each role, and the users routes keep it
  if (!user) return notFound(c)

  // Changing role ends the session this browser had
  const previous = readSessionCookie(c)
  if (previous) await deleteSession(db, previous)

  setSessionCookie(c, await createSession(db, user.id))
  return c.json({ user: toApiUser(user) })
})

// Works without a session too, so the client can always call it
auth.post('/logout', async (c) => {
  const token = readSessionCookie(c)
  if (token) await deleteSession(getDb(c.env.DB), token)
  clearSessionCookie(c)
  return c.body(null, 204)
})

auth.get('/me', requireAuth, (c) => c.json({ user: c.get('user') }))
