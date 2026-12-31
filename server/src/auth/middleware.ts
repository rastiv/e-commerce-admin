import { createMiddleware } from 'hono/factory'
import { hasPermission } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from './cookie'
import { findSession } from './session'
import { toApiUser } from './user'
import type { Permission } from 'shopdesk-shared/roles'
import type { AppEnv } from '../types'

// Who may call a route
export type Access = Permission | 'signed_in' | 'public'

// Every API route except login, logout, health and the uploaded images uses
// one of these. They answer 401 when no one is signed in and 403 when the role
// lacks the permission. On success the route reads the user with
// c.get('user'), and the session with c.get('sessionId').
const guard = (access: Permission | 'signed_in') => {
  const permission = access === 'signed_in' ? undefined : access
  const middleware = createMiddleware<AppEnv>(async (c, next) => {
    const token = readSessionCookie(c)
    const session = token ? await findSession(getDb(c.env.DB), token) : null

    if (!token || !session) {
      // Removes a cookie whose session no longer exists
      if (token) clearSessionCookie(c)
      return c.json({ error: 'unauthorized' }, 401)
    }
    if (session.refreshed) setSessionCookie(c, token)

    if (permission && !hasPermission(session.user.role, permission)) {
      return c.json({ error: 'forbidden' }, 403)
    }

    c.set('user', toApiUser(session.user))
    c.set('sessionId', session.id)
    await next()
  })
  return Object.assign(middleware, { access })
}

// Signed in, with any role
export const requireAuth = guard('signed_in')

export const requirePermission = (permission: Permission) => guard(permission)

// What a guard asks for, or undefined for another handler. The documentation of
// the API reads it, so it cannot say something else.
export const accessOf = (handler: object) =>
  'access' in handler ? (handler.access as Access) : undefined
