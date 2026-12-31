import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { createUser, hasPassword, login, send, signInAs } from './helpers'

type UserBody = { user: Record<string, unknown> }

const NEW_PASSWORD = 'New-Secret-42'

describe('PATCH /api/profile', () => {
  it('lets any role change its own details, but not its role or status', async () => {
    const { cookie } = await signInAs('accountant')

    const response = await send('PATCH', '/api/profile', {
      cookie,
      body: {
        firstName: 'Gwen',
        address: 'Sofia',
        avatar: 'office-girl',
        // Ignored: not part of a profile
        role: 'administrator',
        isActive: false,
      },
    })

    expect(response.status).toBe(200)
    expect((await response.json<UserBody>()).user).toMatchObject({
      firstName: 'Gwen',
      address: 'Sofia',
      avatar: 'office-girl',
      role: 'accountant',
      isActive: true,
    })
  })

  it('changes the email, unless another user has it', async () => {
    const { cookie } = await signInAs('accountant')
    await createUser({ email: 'taken@example.com' })

    const taken = await send('PATCH', '/api/profile', {
      cookie,
      body: { email: 'Taken@example.com' },
    })
    expect(taken.status).toBe(409)
    expect(await taken.json()).toEqual({ error: 'email_taken' })

    const free = await send('PATCH', '/api/profile', {
      cookie,
      body: { email: 'Free@example.com' },
    })
    expect((await free.json<UserBody>()).user.email).toBe('free@example.com')
  })

  it('keeps the email of a demo account', async () => {
    const { cookie } = await signInAs('accountant', { isDefault: true })

    const email = await send('PATCH', '/api/profile', {
      cookie,
      body: { email: 'other@example.com' },
    })
    expect(email.status).toBe(403)
    expect(await email.json()).toEqual({ error: 'demo_account' })

    const name = await send('PATCH', '/api/profile', {
      cookie,
      body: { email: 'accountant@example.com', firstName: 'Gwen' },
    })
    expect(name.status).toBe(200)
  })

  it('answers 401 without a session', async () => {
    const response = await send('PATCH', '/api/profile', { body: {} })
    expect(response.status).toBe(401)
  })
})

describe('PUT /api/profile/password', () => {
  it('needs the current password', async () => {
    const { cookie } = await signInAs('accountant')
    const response = await send('PUT', '/api/profile/password', {
      cookie,
      body: { currentPassword: 'wrong', password: NEW_PASSWORD },
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'wrong_password' })
  })

  it('sets the password and signs out the other browsers', async () => {
    const { cookie, user } = await signInAs('accountant')
    const other = await login('accountant@example.com')

    const response = await send('PUT', '/api/profile/password', {
      cookie,
      body: { currentPassword: 'Correct-Horse-9', password: NEW_PASSWORD },
    })

    expect(response.status).toBe(204)
    expect((await send('GET', '/api/auth/me', { cookie })).status).toBe(200)
    expect((await send('GET', '/api/auth/me', { cookie: other })).status).toBe(
      401,
    )
    const sessions = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?',
    )
      .bind(user.id)
      .first<{ n: number }>()
    expect(sessions?.n).toBe(1)

    expect(await hasPassword('accountant@example.com', 'Correct-Horse-9')).toBe(
      false,
    )
    expect(await hasPassword('accountant@example.com', NEW_PASSWORD)).toBe(true)
  })

  it('refuses a weak password and a demo account', async () => {
    const weak = await signInAs('accountant')
    const response = await send('PUT', '/api/profile/password', {
      cookie: weak.cookie,
      body: { currentPassword: 'Correct-Horse-9', password: 'weak' },
    })
    expect(response.status).toBe(400)

    const demo = await signInAs('manager', { isDefault: true })
    const refused = await send('PUT', '/api/profile/password', {
      cookie: demo.cookie,
      body: { currentPassword: 'Correct-Horse-9', password: NEW_PASSWORD },
    })
    expect(refused.status).toBe(403)
    expect(await refused.json()).toEqual({ error: 'demo_account' })
  })
})
