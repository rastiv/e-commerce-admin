import { Hono } from 'hono'
import * as z from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '../db'
import { users } from '../db/schema'
import { requireAuth } from '../auth/middleware'
import { hashPassword, verifyPassword } from '../auth/password'
import { deleteUserSessions } from '../auth/session'
import { toApiUser } from '../auth/user'
import { isUniqueViolation } from '../lib/db-errors'
import { emailTaken } from '../lib/responses'
import { personSearch } from '../lib/search'
import { readJson } from '../lib/validation'
import { password, userFields } from '../users/fields'
import type { AppEnv } from '../types'

// The signed-in user's own account, for every role. The role and the
// active status cannot change here. A demo account keeps its email and
// password (see src/routes/users.ts).

export const profileBody = z
  .object({
    email: userFields.email,
    firstName: userFields.firstName,
    lastName: userFields.lastName,
    address: userFields.address,
    phone: userFields.phone,
    avatar: userFields.avatar,
  })
  .partial()

export const passwordBody = z.object({
  currentPassword: z.string().min(1).max(1024),
  password,
})

export const profileRoutes = new Hono<AppEnv>()

profileRoutes.patch('/', requireAuth, async (c) => {
  const body = await readJson(c, profileBody)
  if (body.response) return body.response
  const changes = body.data
  const me = c.get('user')

  if (
    me.isDefault &&
    changes.email !== undefined &&
    changes.email !== me.email
  ) {
    return c.json({ error: 'demo_account' }, 403)
  }
  if (Object.keys(changes).length === 0) return c.json({ user: me })

  try {
    const user = await getDb(c.env.DB)
      .update(users)
      .set({ ...changes, search: personSearch({ ...me, ...changes }) })
      .where(eq(users.id, me.id))
      .returning()
      .get()
    return c.json({ user: toApiUser(user) })
  } catch (error) {
    if (isUniqueViolation(error, 'users.email')) {
      return emailTaken(c)
    }
    throw error
  }
})

// Asks for the current password too, so a session left open on a shared
// computer is not enough to take over the account
profileRoutes.put('/password', requireAuth, async (c) => {
  const body = await readJson(c, passwordBody)
  if (body.response) return body.response
  const me = c.get('user')
  if (me.isDefault) return c.json({ error: 'demo_account' }, 403)

  const db = getDb(c.env.DB)
  const row = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, me.id))
    .get()
  const isRight = await verifyPassword(
    body.data.currentPassword,
    row?.passwordHash ?? '',
  )
  if (!isRight) return c.json({ error: 'wrong_password' }, 400)

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(body.data.password) })
    .where(eq(users.id, me.id))
  // Other browsers signed in as this user are signed out
  await deleteUserSessions(db, me.id, c.get('sessionId'))
  return c.body(null, 204)
})
