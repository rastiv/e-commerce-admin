import { describe, expect, it } from 'vitest'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'e-commerce-shared/roles'
import { createCustomer, request, send, signInAs } from './helpers'
import type { Role } from 'e-commerce-shared/roles'

type CustomerBody = { customer: Record<string, unknown> & { id: number } }
type ListBody = { data: Array<Record<string, unknown>>; total: number }

const newCustomer = {
  email: 'Lena.Marsh@Example.com',
  firstName: 'Lena',
  lastName: 'Marsh',
  country: 'IE',
  city: 'Cork',
  address: '',
  phone: '+353 21 000 111',
  gender: 'female',
  birthDate: '1990-02-28',
  isActive: true,
}

const signInAsAdmin = async () => (await signInAs('administrator')).cookie

describe('customers routes, by role', () => {
  const can = (role: Role, permission: string) =>
    (ROLE_PERMISSIONS[role] as ReadonlyArray<string>).includes(permission)

  it.each(ROLE_IDS)('let %s do exactly what its role allows', async (role) => {
    const { cookie } = await signInAs(role)
    const target = await createCustomer()

    const calls: Array<[string, string, string, unknown?]> = [
      ['view_customers', 'GET', '/api/customers'],
      ['view_customers', 'GET', `/api/customers/${target.id}`],
      ['add_customer', 'POST', '/api/customers', newCustomer],
      [
        'edit_customer',
        'PATCH',
        `/api/customers/${target.id}`,
        { city: 'Boston' },
      ],
      ['delete_customer', 'DELETE', `/api/customers/${target.id}`],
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
      ['GET', '/api/customers'],
      ['GET', '/api/customers/1'],
      ['POST', '/api/customers'],
      ['PATCH', '/api/customers/1'],
      ['DELETE', '/api/customers/1'],
    ]) {
      const body = method === 'GET' ? undefined : {}
      const response = await send(method, path, { body })
      expect(response.status, `${method} ${path}`).toBe(401)
    }
  })
})

describe('GET /api/customers', () => {
  const seedCustomers = async () => {
    await createCustomer({
      email: 'ivo@example.com',
      firstName: 'Ivo',
      lastName: 'Dimov',
      city: 'Plovdiv',
      country: 'BG',
      gender: 'male',
    })
    await createCustomer({
      email: 'ann@example.com',
      firstName: 'Ann',
      lastName: 'Carter',
      city: 'Leeds',
      country: 'GB',
      gender: 'female',
    })
    await createCustomer({
      email: 'bo@example.com',
      firstName: 'Bo',
      lastName: 'Berg',
      city: 'Malmo',
      country: 'SE',
    })
  }

  const list = async (cookie: string, query = '') => {
    const response = await send('GET', `/api/customers${query}`, { cookie })
    expect(response.status).toBe(200)
    return await response.json<ListBody>()
  }

  it('sends the API fields, with the total', async () => {
    const cookie = await signInAsAdmin()
    await seedCustomers()

    const body = await list(cookie)
    expect(body.total).toBe(3)
    expect(Object.keys(body.data[0]).sort()).toEqual(
      [
        'address',
        'birthDate',
        'city',
        'country',
        'createdAt',
        'email',
        'firstName',
        'gender',
        'id',
        'isActive',
        'lastName',
        'phone',
        'updatedAt',
      ].sort(),
    )
  })

  it('searches the name, the email and the city', async () => {
    const cookie = await signInAsAdmin()
    await seedCustomers()
    const emails = async (q: string) =>
      (await list(cookie, `?q=${encodeURIComponent(q)}`)).data.map(
        (customer) => customer.email,
      )

    expect(await emails('ivo dim')).toEqual(['ivo@example.com'])
    expect(await emails('ANN@')).toEqual(['ann@example.com'])
    expect(await emails('malmo')).toEqual(['bo@example.com'])
    // % is matched as itself, not as a wildcard
    expect(await emails('%')).toEqual([])
  })

  it('filters by gender', async () => {
    const cookie = await signInAsAdmin()
    await seedCustomers()
    const body = await list(cookie, '?gender=female')
    expect(body.total).toBe(1)
    expect(body.data[0].email).toBe('ann@example.com')
  })

  it('sorts and pages', async () => {
    const cookie = await signInAsAdmin()
    await seedCustomers()

    const byName = await list(cookie, '?sort=name&limit=2')
    expect(byName.total).toBe(3)
    expect(byName.data.map((c) => c.lastName)).toEqual(['Berg', 'Carter'])

    const lastPage = await list(cookie, '?sort=city&order=desc&limit=2&page=2')
    expect(lastPage.data.map((c) => c.city)).toEqual(['Leeds'])
  })

  it('refuses an unknown sort column or gender', async () => {
    const cookie = await signInAsAdmin()
    for (const query of ['?sort=password', '?gender=other', '?limit=500']) {
      const response = await send('GET', `/api/customers${query}`, { cookie })
      expect(response.status, query).toBe(400)
    }
  })
})

describe('customer details', () => {
  it('create a customer, storing the email in lower case and empty texts as null', async () => {
    const cookie = await signInAsAdmin()
    const response = await send('POST', '/api/customers', {
      cookie,
      body: { ...newCustomer, password: 'ignored' },
    })
    expect(response.status).toBe(201)
    const { customer } = await response.json<CustomerBody>()
    expect(customer).toMatchObject({
      email: 'lena.marsh@example.com',
      address: null,
      birthDate: '1990-02-28',
      gender: 'female',
    })
    expect(customer).not.toHaveProperty('password')

    const read = await send('GET', `/api/customers/${customer.id}`, { cookie })
    expect((await read.json<CustomerBody>()).customer.id).toBe(customer.id)
  })

  it('accept a customer without gender and birth date', async () => {
    const cookie = await signInAsAdmin()
    const { gender: _gender, birthDate: _birthDate, ...rest } = newCustomer
    const response = await send('POST', '/api/customers', {
      cookie,
      body: rest,
    })
    expect(response.status).toBe(201)
    const { customer } = await response.json<CustomerBody>()
    expect(customer).toMatchObject({ gender: null, birthDate: null })
  })

  it('refuse invalid fields and list them', async () => {
    const cookie = await signInAsAdmin()
    const response = await send('POST', '/api/customers', {
      cookie,
      body: {
        ...newCustomer,
        country: 'XX',
        // February 2023 has 28 days
        birthDate: '2023-02-29',
        gender: 'other',
      },
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'invalid_request',
      fields: ['country', 'gender', 'birthDate'],
    })
  })

  it('refuse a birth date in the future', async () => {
    const cookie = await signInAsAdmin()
    const nextYear = new Date().getUTCFullYear() + 1
    const response = await send('POST', '/api/customers', {
      cookie,
      body: { ...newCustomer, birthDate: `${nextYear}-01-01` },
    })
    expect(response.status).toBe(400)
  })

  it('refuse an email that another customer has, in any case', async () => {
    const cookie = await signInAsAdmin()
    await createCustomer({ email: 'lena.marsh@example.com' })
    const response = await send('POST', '/api/customers', {
      cookie,
      body: newCustomer,
    })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'email_taken' })

    const other = await createCustomer({ email: 'other@example.com' })
    const patch = await send('PATCH', `/api/customers/${other.id}`, {
      cookie,
      body: { email: 'LENA.MARSH@example.com' },
    })
    expect(patch.status).toBe(409)
  })

  it('change only the fields sent, and move updatedAt', async () => {
    const cookie = await signInAsAdmin()
    const customer = await createCustomer({
      phone: '+1 212 000 000',
      updatedAt: '2025-01-01T00:00:00.000Z',
    })
    const response = await send('PATCH', `/api/customers/${customer.id}`, {
      cookie,
      body: { city: 'Boston', gender: null },
    })
    expect(response.status).toBe(200)
    const { customer: updated } = await response.json<CustomerBody>()
    expect(updated).toMatchObject({
      city: 'Boston',
      phone: '+1 212 000 000',
      gender: null,
    })
    expect(updated.updatedAt).not.toBe('2025-01-01T00:00:00.000Z')
  })

  it('delete a customer', async () => {
    const cookie = await signInAsAdmin()
    const customer = await createCustomer()
    const path = `/api/customers/${customer.id}`
    expect((await send('DELETE', path, { cookie })).status).toBe(204)
    expect((await send('GET', path, { cookie })).status).toBe(404)
    expect((await send('DELETE', path, { cookie })).status).toBe(404)
  })

  it('answer 404 for a missing or malformed id', async () => {
    const cookie = await signInAsAdmin()
    for (const [method, path, body] of [
      ['GET', '/api/customers/999'],
      ['GET', '/api/customers/abc'],
      ['PATCH', '/api/customers/999', { city: 'Rome' }],
      ['PATCH', '/api/customers/999', {}],
      ['DELETE', '/api/customers/0'],
    ] as Array<[string, string, unknown?]>) {
      const response = await send(method, path, { cookie, body })
      expect(response.status, `${method} ${path}`).toBe(404)
    }
  })

  it('refuse a cross-site delete', async () => {
    const cookie = await signInAsAdmin()
    const customer = await createCustomer()
    const response = await request(`/api/customers/${customer.id}`, {
      method: 'DELETE',
      headers: { cookie, 'sec-fetch-site': 'cross-site' },
    })
    expect(response.status).toBe(403)
  })
})
