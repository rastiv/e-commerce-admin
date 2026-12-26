import { and, eq, lte, ne } from 'drizzle-orm'
import { sessions, users } from '../db/schema'
import { toBase64Url, toHex } from '../lib/encoding'
import type { Db } from '../db'

const DAY_MS = 24 * 60 * 60 * 1000

// A session ends after 7 days without use. Each use moves the end forward,
// but at most once a day, so an active user costs one D1 write a day.
export const SESSION_TTL_MS = 7 * DAY_MS
const REFRESH_AFTER_MS = DAY_MS

const TOKEN_BYTES = 32
const encoder = new TextEncoder()

// The database stores only this hash of the token in the cookie
const hashToken = async (token: string) =>
  toHex(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', encoder.encode(token)),
    ),
  )

const expiryFrom = (time: number) =>
  new Date(time + SESSION_TTL_MS).toISOString()

export const createSession = async (db: Db, userId: number) => {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)))
  const now = Date.now()

  await db.batch([
    db.insert(sessions).values({
      id: await hashToken(token),
      userId,
      expiresAt: expiryFrom(now),
    }),
    // Removes this user's expired sessions, so the table does not grow with
    // every login
    db
      .delete(sessions)
      .where(
        and(
          eq(sessions.userId, userId),
          lte(sessions.expiresAt, new Date(now).toISOString()),
        ),
      ),
  ])

  return token
}

// The session and its user, or null when the token is unknown, the session
// has expired, or the user has been deactivated
export const findSession = async (db: Db, token: string) => {
  const id = await hashToken(token)
  const row = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, id))
    .get()
  if (!row) return null

  const now = Date.now()
  // ISO 8601 text in the same format compares in time order
  if (
    row.session.expiresAt <= new Date(now).toISOString() ||
    !row.user.isActive
  ) {
    await db.delete(sessions).where(eq(sessions.id, id))
    return null
  }

  const refreshed =
    Date.parse(row.session.expiresAt) - now < SESSION_TTL_MS - REFRESH_AFTER_MS
  if (refreshed) {
    await db
      .update(sessions)
      .set({ expiresAt: expiryFrom(now) })
      .where(eq(sessions.id, id))
  }

  // refreshed: the cookie should be sent again with the new lifetime
  return { id, user: row.user, refreshed }
}

export const deleteSession = async (db: Db, token: string) => {
  await db.delete(sessions).where(eq(sessions.id, await hashToken(token)))
}

// Signs a user out everywhere, for example after a new password or when the
// account is deactivated. exceptId keeps one session, so a user who changes
// their own password stays signed in where they did it.
export const deleteUserSessions = async (
  db: Db,
  userId: number,
  exceptId?: string,
) => {
  await db
    .delete(sessions)
    .where(
      exceptId
        ? and(eq(sessions.userId, userId), ne(sessions.id, exceptId))
        : eq(sessions.userId, userId),
    )
}
