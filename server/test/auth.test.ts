import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'shopdesk-shared/roles'
import {
  countSessions,
  createUser,
  login,
  postJson,
  request,
  sessionCookie,
  sessionSetCookie,
  withCookie,
} from './helpers'
import type { Role } from 'shopdesk-shared/roles'

const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60

// The demo account of each role, as the seed creates them
const createDemoAccounts = async () => {
  for (const role of ROLE_IDS) {
    await createUser({ email: `${role}@example.com`, role, isDefault: true })
  }
}

const signInAsRole = (role: string, headers: Record<string, string> = {}) =>
  postJson('/api/auth/demo', { role }, headers)

describe('POST /api/auth/demo', () => {
  it.each(ROLE_IDS)(
    'signs in as the %s demo account and sets the session cookie',
    async (role: Role) => {
      await createDemoAccounts()

      const response = await signInAsRole(role)

      expect(response.status).toBe(200)
      const { user } = await response.json<{ user: Record<string, unknown> }>()
      expect(user).toMatchObject({
        email: `${role}@example.com`,
        role,
        isDefault: true,
        permissions: ROLE_PERMISSIONS[role],
      })
      expect(user).not.toHaveProperty('passwordHash')
      expect(JSON.stringify(user)).not.toContain('pbkdf2')

      const cookie = sessionSetCookie(response)
      expect(cookie).toMatch(/^__Host-session=[\w-]{43};/)
      expect(cookie).toContain('HttpOnly')
      expect(cookie).toContain('Secure')
      expect(cookie).toContain('SameSite=Lax')
      expect(cookie).toContain('Path=/')
      expect(cookie).toContain(`Max-Age=${SEVEN_DAYS_IN_SECONDS}`)
      expect(cookie).not.toContain('Domain')

      const me = await request(
        '/api/auth/me',
        withCookie(sessionCookie(response) ?? ''),
      )
      expect((await me.json<{ user: { role: string } }>()).user.role).toBe(role)
    },
  )

  it('signs in only as a demo account, never as another user with the role', async () => {
    await createUser({
      email: 'other.admin@example.com',
      role: 'administrator',
    })
    const response = await signInAsRole('administrator')
    expect(response.status).toBe(404)
    expect(await countSessions()).toBe(0)

    await createDemoAccounts()
    const { user } = await (
      await signInAsRole('administrator')
    ).json<{
      user: { email: string }
    }>()
    expect(user.email).toBe('administrator@example.com')
  })

  it('stores only a hash of the session token', async () => {
    await createDemoAccounts()
    const cookie = sessionCookie(await signInAsRole('accountant')) ?? ''
    const token = cookie.split('=')[1]

    const { results } = await env.DB.prepare('SELECT id FROM sessions').all<{
      id: string
    }>()
    expect(results).toHaveLength(1)
    expect(results[0]?.id).toMatch(/^[0-9a-f]{64}$/)
    expect(results[0]?.id).not.toContain(token)
  })

  it('ends the session this browser had when the role changes', async () => {
    await createDemoAccounts()
    const asGuest = sessionCookie(await signInAsRole('accountant')) ?? ''

    const response = await signInAsRole('manager', { cookie: asGuest })
    expect(response.status).toBe(200)
    expect(await countSessions()).toBe(1)
    expect((await request('/api/auth/me', withCookie(asGuest))).status).toBe(
      401,
    )
  })

  it('keeps the sessions of other visitors with the same role', async () => {
    await createDemoAccounts()
    const first = sessionCookie(await signInAsRole('accountant')) ?? ''
    await signInAsRole('accountant')

    expect(await countSessions()).toBe(2)
    expect((await request('/api/auth/me', withCookie(first))).status).toBe(200)
  })

  it.each([
    ['not JSON', 'role=accountant'],
    ['an unknown role', JSON.stringify({ role: 'superuser' })],
    ['no role', JSON.stringify({})],
  ])('answers 400 to %s', async (_case, body) => {
    await createDemoAccounts()
    const response = await request('/api/auth/demo', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    })
    expect(response.status).toBe(400)
    expect(await countSessions()).toBe(0)
  })

  it('has no password login', async () => {
    await createDemoAccounts()
    const response = await postJson('/api/auth/login', {
      email: 'accountant@example.com',
      password: 'Accountant@01',
    })
    expect(response.status).toBe(404)
  })

  it('refuses a form posted from another site', async () => {
    await createDemoAccounts()
    const response = await request('/api/auth/demo', {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://evil.example',
      },
      body: 'role=administrator',
    })
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'forbidden' })
  })
})

describe('GET /api/auth/me', () => {
  it('returns the signed-in user', async () => {
    await createUser({ role: 'accountant' })
    const cookie = await login('ada@example.com')

    const response = await request('/api/auth/me', withCookie(cookie))
    expect(response.status).toBe(200)
    const { user } = await response.json<{ user: Record<string, unknown> }>()
    expect(user).toMatchObject({
      email: 'ada@example.com',
      role: 'accountant',
      permissions: ROLE_PERMISSIONS.accountant,
    })
    expect(user).not.toHaveProperty('passwordHash')
  })

  it('answers 401 without a session cookie', async () => {
    const response = await request('/api/auth/me')
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'unauthorized' })
  })

  it('answers 401 to an unknown token, and removes the cookie', async () => {
    const response = await request(
      '/api/auth/me',
      withCookie('__Host-session=made-up-token'),
    )
    expect(response.status).toBe(401)
    expect(sessionSetCookie(response)).toContain('Max-Age=0')
  })

  it('does not take the token from a cookie without the __Host- prefix', async () => {
    await createUser()
    const cookie = await login('ada@example.com')
    const token = cookie.split('=')[1]

    const response = await request(
      '/api/auth/me',
      withCookie(`session=${token}`),
    )
    expect(response.status).toBe(401)
  })
})

// A body-less POST, as the browser sends it from the app's own page. The
// browser adds Sec-Fetch-Site and Origin to every POST.
const logout = (headers: Record<string, string> = {}) =>
  request('/api/auth/logout', {
    method: 'POST',
    headers: { 'sec-fetch-site': 'same-origin', ...headers },
  })

describe('POST /api/auth/logout', () => {
  it('ends the session and removes the cookie', async () => {
    await createUser()
    const cookie = await login('ada@example.com')

    const response = await logout({ cookie })
    expect(response.status).toBe(204)
    expect(sessionSetCookie(response)).toContain('Max-Age=0')
    expect(await countSessions()).toBe(0)

    const me = await request('/api/auth/me', withCookie(cookie))
    expect(me.status).toBe(401)
  })

  it('ends only the session of this browser', async () => {
    await createUser()
    const first = await login('ada@example.com')
    const second = await login('ada@example.com')

    await logout({ cookie: first })

    expect((await request('/api/auth/me', withCookie(second))).status).toBe(200)
  })

  it('answers 204 without a session too', async () => {
    const response = await logout()
    expect(response.status).toBe(204)
    expect(sessionCookie(response)).toBe('__Host-session=')
  })

  // Otherwise any site could sign a visitor out
  it('refuses a request that another site starts', async () => {
    await createUser()
    const cookie = await login('ada@example.com')

    const response = await logout({
      cookie,
      'sec-fetch-site': 'cross-site',
      origin: 'https://evil.example',
    })
    expect(response.status).toBe(403)
    expect(await countSessions()).toBe(1)
  })
})
