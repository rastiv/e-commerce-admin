import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import {
  countSessions,
  createUser,
  login,
  request,
  sessionSetCookie,
  withCookie,
} from './helpers'

const DAY_MS = 24 * 60 * 60 * 1000

const expiresAt = async () =>
  (
    await env.DB.prepare('SELECT expires_at FROM sessions').first<{
      expires_at: string
    }>()
  )?.expires_at

// Moves the end of every session, as if time had passed
const setExpiresAt = (time: number) =>
  env.DB.prepare('UPDATE sessions SET expires_at = ?')
    .bind(new Date(time).toISOString())
    .run()

describe('sessions', () => {
  it('last 7 days from login', async () => {
    await createUser()
    const before = Date.now()
    await login('ada@example.com')

    const end = Date.parse((await expiresAt()) ?? '')
    expect(end).toBeGreaterThanOrEqual(before + 7 * DAY_MS)
    expect(end).toBeLessThanOrEqual(Date.now() + 7 * DAY_MS)
  })

  it('end once expired, and the row is removed', async () => {
    await createUser()
    const cookie = await login('ada@example.com')
    await setExpiresAt(Date.now() - 1000)

    const response = await request('/api/auth/me', withCookie(cookie))
    expect(response.status).toBe(401)
    expect(sessionSetCookie(response)).toContain('Max-Age=0')
    expect(await countSessions()).toBe(0)
  })

  it('are not written again within a day of the last extension', async () => {
    await createUser()
    const cookie = await login('ada@example.com')
    const before = await expiresAt()

    const response = await request('/api/auth/me', withCookie(cookie))
    expect(response.status).toBe(200)
    expect(sessionSetCookie(response)).toBeUndefined()
    expect(await expiresAt()).toBe(before)
  })

  it('are extended to 7 days when used after more than a day', async () => {
    await createUser()
    const cookie = await login('ada@example.com')
    // Last extended a day and a minute ago
    await setExpiresAt(Date.now() + 6 * DAY_MS - 60_000)

    const response = await request('/api/auth/me', withCookie(cookie))
    expect(response.status).toBe(200)
    expect(sessionSetCookie(response)).toContain('Max-Age=604800')
    expect(Date.parse((await expiresAt()) ?? '')).toBeGreaterThan(
      Date.now() + 7 * DAY_MS - 60_000,
    )
  })

  it('end when the user is deactivated', async () => {
    const user = await createUser()
    const cookie = await login('ada@example.com')
    await env.DB.prepare('UPDATE users SET is_active = 0 WHERE id = ?')
      .bind(user.id)
      .run()

    const response = await request('/api/auth/me', withCookie(cookie))
    expect(response.status).toBe(401)
    expect(await countSessions()).toBe(0)
  })

  it('are deleted with their user', async () => {
    const user = await createUser()
    await login('ada@example.com')
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run()

    expect(await countSessions()).toBe(0)
  })

  it("expired ones are removed at the user's next login", async () => {
    await createUser()
    await login('ada@example.com')
    await setExpiresAt(Date.now() - 1000)

    await login('ada@example.com')
    expect(await countSessions()).toBe(1)
  })
})
