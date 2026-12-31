import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'shopdesk-shared/roles'
import {
  PASSWORD,
  countSessions,
  createUser,
  hasPassword,
  login,
  request,
  send,
  signInAs,
} from './helpers'
import type { Role } from 'shopdesk-shared/roles'

type UserBody = { user: Record<string, unknown> & { id: number } }
type ListBody = { data: Array<Record<string, unknown>>; total: number }

const NEW_PASSWORD = 'New-Secret-42'

const newUser = {
  email: 'new.user@example.com',
  firstName: 'New',
  lastName: 'User',
  address: '',
  phone: '+359 888 000 111',
  role: 'moderator',
  avatar: 'office-man',
  isActive: true,
  password: NEW_PASSWORD,
}

const sessionsOf = async (userId: number) =>
  (
    await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?')
      .bind(userId)
      .first<{ n: number }>()
  )?.n

describe('users routes, by role', () => {
  // What each route needs, as the role matrix grants it
  const can = (role: Role, permission: string) =>
    (ROLE_PERMISSIONS[role] as ReadonlyArray<string>).includes(permission)

  it.each(ROLE_IDS)('let %s do exactly what its role allows', async (role) => {
    const { cookie } = await signInAs(role)
    const target = await createUser({ email: 'target@example.com' })

    const calls: Array<[string, string, string, unknown?]> = [
      ['view_users', 'GET', '/api/users'],
      ['view_users', 'GET', `/api/users/${target.id}`],
      ['add_user', 'POST', '/api/users', newUser],
      ['edit_user', 'PATCH', `/api/users/${target.id}`, { firstName: 'Tess' }],
      [
        'edit_user',
        'PUT',
        `/api/users/${target.id}/password`,
        { password: NEW_PASSWORD },
      ],
      ['delete_user', 'DELETE', `/api/users/${target.id}`],
    ]

    for (const [permission, method, path, body] of calls) {
      const response = await send(method, path, { cookie, body })
      const label = `${role} ${method} ${path}`
      if (can(role, permission)) {
        expect(response.status, label).toBeLessThan(300)
      } else {
        expect(response.status, label).toBe(403)
        expect(await response.json()).toEqual({ error: 'forbidden' })
      }
    }
  })

  it('answer 401 without a session', async () => {
    for (const [method, path] of [
      ['GET', '/api/users'],
      ['GET', '/api/users/1'],
      ['POST', '/api/users'],
      ['PATCH', '/api/users/1'],
      ['PUT', '/api/users/1/password'],
      ['DELETE', '/api/users/1'],
    ] as const) {
      const response = await send(method, path, {
        body: method === 'GET' ? undefined : {},
      })
      expect(response.status, `${method} ${path}`).toBe(401)
    }
  })
})

describe('GET /api/users', () => {
  const seedList = async () => {
    const { cookie } = await signInAs('manager', {
      email: 'zoe.manager@example.com',
      firstName: 'Zoe',
      lastName: 'Young',
    })
    await createUser({
      email: 'ada@example.com',
      firstName: 'Ada',
      lastName: 'Lovelace',
      role: 'administrator',
    })
    await createUser({
      email: 'grace@example.com',
      firstName: 'Grace',
      lastName: 'Hopper',
      role: 'accountant',
      isActive: false,
    })
    await createUser({
      email: 'percent_100@example.com',
      firstName: 'Per',
      lastName: 'Cent',
      role: 'moderator',
    })
    return cookie
  }

  const list = async (cookie: string, query = '') => {
    const response = await send('GET', `/api/users${query}`, { cookie })
    expect(response.status).toBe(200)
    return response.json<ListBody>()
  }

  it('returns a page of users and the total, without password hashes', async () => {
    const cookie = await seedList()
    const body = await list(cookie)

    expect(body.total).toBe(4)
    expect(body.data.map((user) => user.id)).toEqual([1, 2, 3, 4])
    expect(JSON.stringify(body)).not.toContain('passwordHash')
    expect(JSON.stringify(body)).not.toContain('pbkdf2')
  })

  it('pages', async () => {
    const cookie = await seedList()
    const body = await list(cookie, '?limit=2&page=2')
    expect(body.total).toBe(4)
    expect(body.data.map((user) => user.email)).toEqual([
      'grace@example.com',
      'percent_100@example.com',
    ])
  })

  it('searches the full name and the email, ignoring case', async () => {
    const cookie = await seedList()
    const emails = async (q: string) =>
      (await list(cookie, `?q=${encodeURIComponent(q)}`)).data.map(
        (user) => user.email,
      )

    expect(await emails('ADA LOVE')).toEqual(['ada@example.com'])
    expect(await emails('hopper')).toEqual(['grace@example.com'])
    expect(await emails('grace@')).toEqual(['grace@example.com'])
    // _ and % are matched as themselves, not as wildcards
    expect(await emails('t_1')).toEqual(['percent_100@example.com'])
    expect(await emails('%')).toEqual([])
  })

  it('finds Cyrillic names whatever their case, also after a change', async () => {
    const { cookie } = await signInAs('administrator')
    const find = async (q: string) =>
      (await list(cookie, `?q=${encodeURIComponent(q)}`)).total

    const added = await send('POST', '/api/users', {
      cookie,
      body: { ...newUser, firstName: 'Мария', lastName: 'Йорданова' },
    })
    const { user } = await added.json<{ user: { id: number } }>()
    expect(await find('мария йорд')).toBe(1)
    expect(await find('МАРИЯ')).toBe(1)

    // Only what is sent changes, and the search follows it
    await send('PATCH', `/api/users/${user.id}`, {
      cookie,
      body: { lastName: 'Щерева' },
    })
    expect(await find('мария щерева')).toBe(1)
    expect(await find('йорданова')).toBe(0)

    // The same for a name changed in the profile
    await send('PATCH', '/api/profile', {
      cookie,
      body: { firstName: 'Ева' },
    })
    expect(await find('ева lovelace')).toBe(1)
  })

  it('filters by role and sorts', async () => {
    const cookie = await seedList()

    const guests = await list(cookie, '?role=accountant')
    expect(guests.total).toBe(1)
    expect(guests.data[0]?.email).toBe('grace@example.com')

    const byName = await list(cookie, '?sort=name&order=desc')
    expect(byName.data.map((user) => user.lastName)).toEqual([
      'Young',
      'Lovelace',
      'Hopper',
      'Cent',
    ])

    const byStatus = await list(cookie, '?sort=status&order=asc')
    expect(byStatus.data[0]?.email).toBe('grace@example.com')
  })

  it('refuses a query it does not know', async () => {
    const cookie = await seedList()
    for (const query of [
      '?limit=1000',
      '?page=0',
      '?sort=password',
      '?role=root',
    ]) {
      const response = await send('GET', `/api/users${query}`, { cookie })
      expect(response.status, query).toBe(400)
    }
  })
})

describe('GET /api/users/:id', () => {
  it('returns the user, or 404', async () => {
    const { cookie, user } = await signInAs('administrator')

    const found = await send('GET', `/api/users/${user.id}`, { cookie })
    expect(found.status).toBe(200)
    expect((await found.json<UserBody>()).user).toMatchObject({
      id: user.id,
      email: 'administrator@example.com',
    })

    for (const id of ['999', 'abc', '0', '1.5']) {
      const response = await send('GET', `/api/users/${id}`, { cookie })
      expect(response.status, id).toBe(404)
    }
  })
})

describe('POST /api/users', () => {
  it('creates a user who can sign in with the password', async () => {
    const { cookie } = await signInAs('administrator')

    const response = await send('POST', '/api/users', {
      cookie,
      body: {
        ...newUser,
        email: '  New.User@Example.com ',
        // Ignored: permissions come from the role
        permissions: ['delete_user'],
      },
    })

    expect(response.status).toBe(201)
    const { user } = await response.json<UserBody>()
    expect(user).toMatchObject({
      email: 'new.user@example.com',
      role: 'moderator',
      address: null,
      isDefault: false,
      permissions: ROLE_PERMISSIONS.moderator,
    })
    expect(user).not.toHaveProperty('passwordHash')
    expect(await hasPassword('new.user@example.com', NEW_PASSWORD)).toBe(true)
  })

  it('refuses an email that is taken, in any case', async () => {
    const { cookie } = await signInAs('administrator')
    const response = await send('POST', '/api/users', {
      cookie,
      body: { ...newUser, email: 'ADMINISTRATOR@example.com' },
    })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'email_taken' })
  })

  it('names the fields that fail', async () => {
    const { cookie } = await signInAs('administrator')
    const response = await send('POST', '/api/users', {
      cookie,
      body: {
        ...newUser,
        email: 'not-an-email',
        password: 'short',
        role: 'root',
      },
    })
    expect(response.status).toBe(400)
    const body = await response.json<{ error: string; fields: Array<string> }>()
    expect(body.error).toBe('invalid_request')
    expect(body.fields.sort()).toEqual(['email', 'password', 'role'])
  })
})

describe('PATCH /api/users/:id', () => {
  it('changes the given fields and the update time', async () => {
    const { cookie } = await signInAs('administrator')
    const target = await createUser({ email: 'target@example.com' })

    const response = await send('PATCH', `/api/users/${target.id}`, {
      cookie,
      body: { firstName: 'Tess', phone: '' },
    })

    expect(response.status).toBe(200)
    const { user } = await response.json<UserBody>()
    expect(user).toMatchObject({
      firstName: 'Tess',
      lastName: 'Lovelace',
      phone: null,
    })
    expect(user.updatedAt).not.toBe(target.updatedAt)
  })

  it('refuses an email that another user has', async () => {
    const { cookie } = await signInAs('administrator')
    const target = await createUser({ email: 'target@example.com' })
    const response = await send('PATCH', `/api/users/${target.id}`, {
      cookie,
      body: { email: 'administrator@example.com' },
    })
    expect(response.status).toBe(409)
  })

  it('ends the sessions of a user who is deactivated', async () => {
    const { cookie } = await signInAs('administrator')
    const target = await createUser({ email: 'target@example.com' })
    await login('target@example.com')

    const response = await send('PATCH', `/api/users/${target.id}`, {
      cookie,
      body: { isActive: false },
    })
    expect(response.status).toBe(200)
    expect(await sessionsOf(target.id)).toBe(0)
  })

  it('lets a role change apply at once', async () => {
    const { cookie } = await signInAs('administrator')
    const target = await createUser({
      email: 'target@example.com',
      role: 'accountant',
    })
    const targetCookie = await login('target@example.com')

    expect(
      (await send('GET', '/api/users', { cookie: targetCookie })).status,
    ).toBe(403)
    await send('PATCH', `/api/users/${target.id}`, {
      cookie,
      body: { role: 'manager' },
    })
    expect(
      (await send('GET', '/api/users', { cookie: targetCookie })).status,
    ).toBe(200)
  })

  describe('a demo account', () => {
    const setUp = async () => {
      const { cookie } = await signInAs('administrator')
      const demo = await createUser({
        email: 'accountant@example.com',
        role: 'accountant',
        isDefault: true,
      })
      return { cookie, demo }
    }

    it('may get a new name, address, phone and avatar', async () => {
      const { cookie, demo } = await setUp()
      const response = await send('PATCH', `/api/users/${demo.id}`, {
        cookie,
        body: {
          firstName: 'Gwen',
          address: 'Sofia',
          phone: '+359 1',
          avatar: 'office-girl',
          // The form sends these too, unchanged
          email: 'accountant@example.com',
          role: 'accountant',
          isActive: true,
        },
      })
      expect(response.status).toBe(200)
    })

    it.each([
      ['email', { email: 'other@example.com' }],
      ['role', { role: 'administrator' }],
      ['status', { isActive: false }],
    ])('keeps its %s', async (_field, body) => {
      const { cookie, demo } = await setUp()
      const response = await send('PATCH', `/api/users/${demo.id}`, {
        cookie,
        body,
      })
      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ error: 'demo_account' })
    })
  })

  describe('your own account', () => {
    it('keeps its role and stays active', async () => {
      const { cookie, user } = await signInAs('administrator')
      for (const body of [{ role: 'accountant' }, { isActive: false }]) {
        const response = await send('PATCH', `/api/users/${user.id}`, {
          cookie,
          body,
        })
        expect(response.status).toBe(403)
        expect(await response.json()).toEqual({ error: 'own_account' })
      }
    })

    it('may get a new name', async () => {
      const { cookie, user } = await signInAs('administrator')
      const response = await send('PATCH', `/api/users/${user.id}`, {
        cookie,
        body: { firstName: 'Augusta', role: 'administrator', isActive: true },
      })
      expect(response.status).toBe(200)
    })
  })
})

describe('PUT /api/users/:id/password', () => {
  it('sets the password and signs the user out everywhere', async () => {
    const { cookie } = await signInAs('administrator')
    const target = await createUser({ email: 'target@example.com' })
    await login('target@example.com')

    const response = await send('PUT', `/api/users/${target.id}/password`, {
      cookie,
      body: { password: NEW_PASSWORD },
    })

    expect(response.status).toBe(204)
    expect(await sessionsOf(target.id)).toBe(0)
    expect(await hasPassword('target@example.com', PASSWORD)).toBe(false)
    expect(await hasPassword('target@example.com', NEW_PASSWORD)).toBe(true)
  })

  it('keeps the current session when you set your own', async () => {
    const { cookie, user } = await signInAs('administrator')
    await login('administrator@example.com')
    expect(await sessionsOf(user.id)).toBe(2)

    await send('PUT', `/api/users/${user.id}/password`, {
      cookie,
      body: { password: NEW_PASSWORD },
    })

    expect(await sessionsOf(user.id)).toBe(1)
    expect((await send('GET', '/api/auth/me', { cookie })).status).toBe(200)
  })

  it('refuses a weak password and a demo account', async () => {
    const { cookie } = await signInAs('administrator')
    const target = await createUser({ email: 'target@example.com' })
    const weak = await send('PUT', `/api/users/${target.id}/password`, {
      cookie,
      body: { password: 'password' },
    })
    expect(weak.status).toBe(400)

    const demo = await createUser({
      email: 'accountant@example.com',
      isDefault: true,
    })
    const response = await send('PUT', `/api/users/${demo.id}/password`, {
      cookie,
      body: { password: NEW_PASSWORD },
    })
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'demo_account' })
  })
})

describe('DELETE /api/users/:id', () => {
  it('deletes the user and their sessions', async () => {
    const { cookie } = await signInAs('administrator')
    const target = await createUser({ email: 'target@example.com' })
    await login('target@example.com')

    const response = await send('DELETE', `/api/users/${target.id}`, { cookie })

    expect(response.status).toBe(204)
    expect(
      (await send('GET', `/api/users/${target.id}`, { cookie })).status,
    ).toBe(404)
    expect(await countSessions()).toBe(1)
  })

  it('refuses a demo account, your own account and an unknown id', async () => {
    const { cookie, user } = await signInAs('administrator')
    const demo = await createUser({
      email: 'accountant@example.com',
      isDefault: true,
    })

    const cases: Array<[number, number, string?]> = [
      [demo.id, 403, 'demo_account'],
      [user.id, 403, 'own_account'],
      [999, 404, 'not_found'],
    ]
    for (const [id, status, error] of cases) {
      const response = await send('DELETE', `/api/users/${id}`, { cookie })
      expect(response.status, String(id)).toBe(status)
      expect(await response.json()).toEqual({ error })
    }
  })

  it('refuses a request that another site starts', async () => {
    const { cookie } = await signInAs('administrator')
    const target = await createUser({ email: 'target@example.com' })
    const response = await request(`/api/users/${target.id}`, {
      method: 'DELETE',
      headers: { cookie, 'sec-fetch-site': 'cross-site' },
    })
    expect(response.status).toBe(403)
  })
})
