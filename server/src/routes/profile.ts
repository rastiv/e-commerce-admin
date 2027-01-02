import { Hono } from 'hono'
import * as z from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '../db'
import { users } from '../db/schema'
import { requireAuth } from '../auth/middleware'
import { toApiUser } from '../auth/user'
import { isUniqueViolation } from '../lib/db-errors'
import { emailTaken } from '../lib/responses'
import { personSearch } from '../lib/search'
import { readJson } from '../lib/validation'
import { userFields } from '../users/fields'
import type { AppEnv } from '../types'

// The signed-in user's own account, for every role. The role and the
// active status cannot change here. A demo account keeps its email
// (see src/routes/users.ts).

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
