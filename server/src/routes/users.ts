import { Hono } from 'hono'
import * as z from 'zod'
import { and, asc, count, desc, eq, or, sql } from 'drizzle-orm'
import { PERMISSIONS, ROLE_IDS } from 'e-commerce-shared/roles'
import { getDb } from '../db'
import { users } from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { hashPassword } from '../auth/password'
import { deleteUserSessions } from '../auth/session'
import { toApiUser } from '../auth/user'
import { isUniqueViolation } from '../lib/db-errors'
import { readId, readJson, readQuery } from '../lib/validation'
import { password, userFields } from '../users/fields'
import type { Context } from 'hono'
import type { SQL } from 'drizzle-orm'
import type { AppEnv } from '../types'

// Rules that no permission lifts:
// - A demo account (isDefault) keeps what one needs to sign in: its email,
//   password, role and active status cannot change, and it cannot be
//   deleted. Visitors share these accounts, so one visitor could otherwise
//   lock everyone out until the nightly restore. Its name, address, phone
//   and avatar may change.
// - No one can delete their own account, deactivate it or change its role,
//   so an administrator cannot lock themselves out by mistake.

const demoAccount = (c: Context) => c.json({ error: 'demo_account' }, 403)
const ownAccount = (c: Context) => c.json({ error: 'own_account' }, 403)
const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const emailTaken = (c: Context) => c.json({ error: 'email_taken' }, 409)

const sortColumns = {
  id: [users.id],
  name: [users.lastName, users.firstName],
  email: [users.email],
  role: [users.role],
  status: [users.isActive],
  createdAt: [users.createdAt],
  updatedAt: [users.updatedAt],
}

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  // Always paginated, to keep D1 reads low
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sort: z
    .enum(Object.keys(sortColumns) as [keyof typeof sortColumns])
    .default('id'),
  order: z.enum(['asc', 'desc']).default('asc'),
  // Matches the name or the email. LIKE ignores case only for ASCII,
  // which is enough for these fields.
  q: z.string().trim().max(100).optional(),
  role: z.enum(ROLE_IDS).optional(),
})

// % and _ in the search text are matched as themselves
const likePattern = (text: string) =>
  `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
const like = (column: SQL | typeof users.email, pattern: string) =>
  sql`${column} LIKE ${pattern} ESCAPE '\\'`

const createBody = z.object({ ...userFields, password })
const updateBody = z.object(userFields).partial()
const passwordBody = z.object({ password })

export const usersRoutes = new Hono<AppEnv>()

usersRoutes.get('/', requirePermission(PERMISSIONS.VIEW_USERS), async (c) => {
  const query = readQuery(c, listQuery)
  if (query.response) return query.response
  const { page, limit, sort, order, q, role } = query.data

  const conditions: Array<SQL | undefined> = []
  if (q) {
    const pattern = likePattern(q)
    conditions.push(
      or(
        like(sql`${users.firstName} || ' ' || ${users.lastName}`, pattern),
        like(users.email, pattern),
      ),
    )
  }
  if (role) conditions.push(eq(users.role, role))
  const where = and(...conditions)

  const direction = order === 'desc' ? desc : asc
  const db = getDb(c.env.DB)
  // One round trip for the page and the total
  const [rows, [totalRow]] = await db.batch([
    db
      .select()
      .from(users)
      .where(where)
      // The id last, so rows with equal values keep a stable order across
      // pages
      .orderBy(...sortColumns[sort].map(direction), direction(users.id))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ total: count() }).from(users).where(where),
  ])

  return c.json({ data: rows.map(toApiUser), total: totalRow.total })
})

usersRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_USERS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)

    const user = await getDb(c.env.DB)
      .select()
      .from(users)
      .where(eq(users.id, id))
      .get()
    return user ? c.json({ user: toApiUser(user) }) : notFound(c)
  },
)

usersRoutes.post('/', requirePermission(PERMISSIONS.ADD_USER), async (c) => {
  const body = await readJson(c, createBody)
  if (body.response) return body.response
  const { password: newPassword, ...values } = body.data

  try {
    const user = await getDb(c.env.DB)
      .insert(users)
      .values({ ...values, passwordHash: await hashPassword(newPassword) })
      .returning()
      .get()
    return c.json({ user: toApiUser(user) }, 201)
  } catch (error) {
    if (isUniqueViolation(error, 'users.email')) return emailTaken(c)
    throw error
  }
})

usersRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_USER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateBody)
    if (body.response) return body.response
    const changes = body.data

    const db = getDb(c.env.DB)
    const existing = await db.select().from(users).where(eq(users.id, id)).get()
    if (!existing) return notFound(c)

    // A form sends every field, so a field only counts when its value differs
    const emailChanges =
      changes.email !== undefined && changes.email !== existing.email
    const roleChanges =
      changes.role !== undefined && changes.role !== existing.role
    const statusChanges =
      changes.isActive !== undefined && changes.isActive !== existing.isActive

    if (existing.isDefault && (emailChanges || roleChanges || statusChanges)) {
      return demoAccount(c)
    }
    if (id === c.get('user').id && (roleChanges || statusChanges)) {
      return ownAccount(c)
    }
    if (Object.keys(changes).length === 0) {
      return c.json({ user: toApiUser(existing) })
    }

    try {
      const user = await db
        .update(users)
        .set(changes)
        .where(eq(users.id, id))
        .returning()
        .get()
      // findSession refuses an inactive user anyway; this also frees the rows
      if (statusChanges && !user.isActive) await deleteUserSessions(db, id)
      return c.json({ user: toApiUser(user) })
    } catch (error) {
      if (isUniqueViolation(error, 'users.email')) return emailTaken(c)
      throw error
    }
  },
)

usersRoutes.put(
  '/:id/password',
  requirePermission(PERMISSIONS.EDIT_USER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, passwordBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    const existing = await db.select().from(users).where(eq(users.id, id)).get()
    if (!existing) return notFound(c)
    if (existing.isDefault) return demoAccount(c)

    await db
      .update(users)
      .set({ passwordHash: await hashPassword(body.data.password) })
      .where(eq(users.id, id))
    // Whoever knew the old password is signed out. An administrator who sets
    // their own password stays signed in here.
    const isSelf = id === c.get('user').id
    await deleteUserSessions(db, id, isSelf ? c.get('sessionId') : undefined)
    return c.body(null, 204)
  },
)

usersRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_USER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)

    const db = getDb(c.env.DB)
    const existing = await db.select().from(users).where(eq(users.id, id)).get()
    if (!existing) return notFound(c)
    if (existing.isDefault) return demoAccount(c)
    if (id === c.get('user').id) return ownAccount(c)

    // The user's sessions go with it (ON DELETE CASCADE)
    await db.delete(users).where(eq(users.id, id))
    return c.body(null, 204)
  },
)
