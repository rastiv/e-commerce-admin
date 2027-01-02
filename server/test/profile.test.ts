import { describe, expect, it } from 'vitest'
import { createUser, send, signInAs } from './helpers'

type UserBody = { user: Record<string, unknown> }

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
