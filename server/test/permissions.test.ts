import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import { env } from 'cloudflare:workers'
import {
  PERMISSIONS,
  ROLE_IDS,
  ROLE_PERMISSIONS,
} from 'e-commerce-shared/roles'
import { requireAuth, requirePermission } from '../src/auth/middleware'
import { createUser, login, withCookie } from './helpers'
import type { Role } from 'e-commerce-shared/roles'
import type { AppEnv } from '../src/types'

// A test app with one route per permission, so every role can be checked
// against every permission before the real routes exist
const app = new Hono<AppEnv>()
app.get('/signed-in', requireAuth, (c) => c.json({ role: c.get('user').role }))
for (const permission of Object.values(PERMISSIONS)) {
  app.get(`/${permission}`, requirePermission(permission), (c) =>
    c.json({ role: c.get('user').role }),
  )
}

const call = (path: string, cookie?: string) =>
  app.request(path, cookie ? withCookie(cookie) : {}, env)

describe('permission middleware', () => {
  let cookies: Record<Role, string>

  beforeEach(async () => {
    const entries = []
    for (const role of ROLE_IDS) {
      await createUser({ email: `${role}@example.com`, role })
      entries.push([role, await login(`${role}@example.com`)] as const)
    }
    cookies = Object.fromEntries(entries) as Record<Role, string>
  })

  it('answers 401 to every route without a session', async () => {
    for (const path of ['/signed-in', ...Object.values(PERMISSIONS)]) {
      const response = await call(path.startsWith('/') ? path : `/${path}`)
      expect(response.status, path).toBe(401)
      expect(await response.json()).toEqual({ error: 'unauthorized' })
    }
  })

  it.each(ROLE_IDS)('lets %s through when signed in', async (role) => {
    const response = await call('/signed-in', cookies[role])
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ role })
  })

  it.each(ROLE_IDS)(
    'gives %s exactly the permissions of its role',
    async (role) => {
      for (const permission of Object.values(PERMISSIONS)) {
        const response = await call(`/${permission}`, cookies[role])
        const allowed = ROLE_PERMISSIONS[role].includes(permission)

        expect(response.status, `${role} ${permission}`).toBe(
          allowed ? 200 : 403,
        )
        if (!allowed) {
          expect(await response.json()).toEqual({ error: 'forbidden' })
        }
      }
    },
  )

  it('follows a role change at once, as the role is read on each request', async () => {
    await env.DB.prepare("UPDATE users SET role = 'guest' WHERE email = ?")
      .bind('administrator@example.com')
      .run()

    const response = await call(
      `/${PERMISSIONS.DELETE_USER}`,
      cookies.administrator,
    )
    expect(response.status).toBe(403)
  })
})
