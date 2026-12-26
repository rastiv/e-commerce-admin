import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { ROLE_PERMISSIONS } from 'e-commerce-shared/roles'
import { verifyPassword } from '../src/auth/password'
import {
  PASSWORD,
  countSessions,
  createUser,
  hashWithIterations,
  login,
  postJson,
  request,
  sessionCookie,
  sessionSetCookie,
  withCookie,
} from './helpers'

const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60

describe('POST /api/auth/login', () => {
  it('signs in, sets the session cookie and returns the user', async () => {
    await createUser({ email: 'ada@example.com', role: 'manager' })

    const response = await postJson('/api/auth/login', {
      email: 'ada@example.com',
      password: PASSWORD,
    })

    expect(response.status).toBe(200)
    const { user } = await response.json<{ user: Record<string, unknown> }>()
    expect(user).toMatchObject({
      email: 'ada@example.com',
      firstName: 'Ada',
      role: 'manager',
      isActive: true,
      permissions: ROLE_PERMISSIONS.manager,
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
  })

  it('stores only a hash of the session token', async () => {
    await createUser()
    const cookie = await login('ada@example.com')
    const token = cookie.split('=')[1]

    const { results } = await env.DB.prepare('SELECT id FROM sessions').all<{
      id: string
    }>()
    expect(results).toHaveLength(1)
    expect(results[0]?.id).toMatch(/^[0-9a-f]{64}$/)
    expect(results[0]?.id).not.toContain(token)
  })

  it('ignores case and spaces around the email', async () => {
    await createUser({ email: 'ada@example.com' })
    const response = await postJson('/api/auth/login', {
      email: '  Ada@Example.COM ',
      password: PASSWORD,
    })
    expect(response.status).toBe(200)
  })

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await createUser({ email: 'ada@example.com' })

    for (const credentials of [
      { email: 'ada@example.com', password: 'wrong' },
      { email: 'nobody@example.com', password: PASSWORD },
    ]) {
      const response = await postJson('/api/auth/login', credentials)
      expect(response.status).toBe(401)
      expect(await response.json()).toEqual({ error: 'invalid_credentials' })
      expect(sessionSetCookie(response)).toBeUndefined()
    }
    expect(await countSessions()).toBe(0)
  })

  it('refuses a deactivated account, but tells only someone with the password', async () => {
    await createUser({ email: 'ada@example.com', isActive: false })

    const right = await postJson('/api/auth/login', {
      email: 'ada@example.com',
      password: PASSWORD,
    })
    expect(right.status).toBe(403)
    expect(await right.json()).toEqual({ error: 'account_inactive' })

    const wrong = await postJson('/api/auth/login', {
      email: 'ada@example.com',
      password: 'wrong',
    })
    expect(wrong.status).toBe(401)
    expect(await countSessions()).toBe(0)
  })

  it.each([
    ['not JSON', 'email=ada@example.com'],
    ['a JSON array', '[]'],
    ['no password', JSON.stringify({ email: 'ada@example.com' })],
    ['an empty email', JSON.stringify({ email: ' ', password: PASSWORD })],
    ['a number', JSON.stringify({ email: 'ada@example.com', password: 1234 })],
    [
      'a password too long to hash',
      JSON.stringify({ email: 'ada@example.com', password: 'x'.repeat(1025) }),
    ],
  ])('answers 400 to %s', async (_case, body) => {
    const response = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_request' })
  })

  it('replaces a hash with older settings, keeping updatedAt', async () => {
    const user = await createUser({
      passwordHash: await hashWithIterations(PASSWORD, 1000),
    })

    await login('ada@example.com')

    const row = await env.DB.prepare(
      'SELECT password_hash, updated_at FROM users WHERE id = ?',
    )
      .bind(user.id)
      .first<{ password_hash: string; updated_at: string }>()
    expect(row?.password_hash).toMatch(/^pbkdf2_sha256\$100000\$/)
    expect(await verifyPassword(PASSWORD, row?.password_hash ?? '')).toEqual({
      valid: true,
      needsRehash: false,
    })
    expect(row?.updated_at).toBe(user.updatedAt)
  })

  it('refuses a form posted from another site', async () => {
    await createUser()
    const response = await request('/api/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://evil.example',
      },
      body: `email=ada@example.com&password=${PASSWORD}`,
    })
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'forbidden' })
  })
})

describe('GET /api/auth/me', () => {
  it('returns the signed-in user', async () => {
    await createUser({ role: 'guest' })
    const cookie = await login('ada@example.com')

    const response = await request('/api/auth/me', withCookie(cookie))
    expect(response.status).toBe(200)
    const { user } = await response.json<{ user: Record<string, unknown> }>()
    expect(user).toMatchObject({
      email: 'ada@example.com',
      role: 'guest',
      permissions: ROLE_PERMISSIONS.guest,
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
