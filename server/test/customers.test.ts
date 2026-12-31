import { describe, expect, it } from 'vitest'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'shopdesk-shared/roles'
import { env } from 'cloudflare:workers'
import { toSearch } from '../src/lib/search'
import {
  createAddress,
  createCustomer,
  request,
  send,
  signInAs,
} from './helpers'
import type { Role } from 'shopdesk-shared/roles'

type CustomerBody = { customer: Record<string, unknown> & { id: number } }
type ListBody = { data: Array<Record<string, unknown>>; total: number }

const newCustomer = {
  email: 'Lena.Marsh@Example.com',
  firstName: 'Lena',
  lastName: 'Marsh',
  phone: '+353 21 000 111',
  gender: 'female',
  birthDate: '1990-02-28',
  isActive: true,
}

const newAddress = {
  firstName: 'Lena',
  lastName: 'Marsh',
  phone: '',
  country: 'IE',
  city: 'Cork',
  postalCode: 'T12 AB34',
  address: '1 Test Street',
  isDefault: true,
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
      ['edit_customer', 'PATCH', `/api/customers/${target.id}`, { phone: '1' }],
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
    const ivo = await createCustomer({
      email: 'ivo@example.com',
      firstName: 'Ivo',
      lastName: 'Dimov',
      gender: 'male',
    })
    await createAddress({ customerId: ivo.id, city: 'Plovdiv', country: 'BG' })
    const ann = await createCustomer({
      email: 'ann@example.com',
      firstName: 'Ann',
      lastName: 'Carter',
      gender: 'female',
    })
    await createAddress({ customerId: ann.id, city: 'Leeds', country: 'GB' })
    const bo = await createCustomer({
      email: 'bo@example.com',
      firstName: 'Bo',
      lastName: 'Berg',
    })
    await createAddress({ customerId: bo.id, city: 'Malmo', country: 'SE' })
    // Not the default one, so not the one that shows
    await createAddress({ customerId: bo.id, city: 'Oslo', isDefault: false })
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
        'averageOrder',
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
        'lastOrderAt',
        'marketingConsentAt',
        'orderCount',
        'phone',
        'registeredAt',
        'segment',
        'spent',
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

  it('finds Cyrillic text whatever its case, also after a change', async () => {
    const cookie = await signInAsAdmin()
    const find = async (q: string) =>
      (await list(cookie, `?q=${encodeURIComponent(q)}`)).total

    const added = await send('POST', '/api/customers', {
      cookie,
      body: {
        ...newCustomer,
        firstName: 'Иван',
        lastName: 'Йорданов',
        addresses: [{ ...newAddress, city: 'София' }],
      },
    })
    const { customer } = await added.json<CustomerBody>()
    for (const q of ['иван', 'ИВАН ЙОРД', 'софия', 'ОФИ']) {
      expect(await find(q), q).toBe(1)
    }

    // Only what is sent changes, and the search follows it
    const path = `/api/customers/${customer.id}`
    await send('PATCH', path, { cookie, body: { lastName: 'Щерев' } })
    expect(await find('иван щерев')).toBe(1)
    expect(await find('йорданов')).toBe(0)
    expect(await find('софия')).toBe(1)
    await send('PATCH', path, {
      cookie,
      body: { addresses: [{ ...newAddress, city: 'Ямбол' }] },
    })
    expect(await find('ямбол')).toBe(1)
    expect(await find('софия')).toBe(0)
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
    for (const query of [
      '?sort=password',
      '?gender=other',
      '?type=other',
      '?segment=other',
      '?limit=500',
    ]) {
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
      segment: 'no_orders',
      orderCount: 0,
      spent: 0,
      marketingConsentAt: null,
      addresses: [],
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
        phone: 'x'.repeat(201),
        // February 2023 has 28 days
        birthDate: '2023-02-29',
        gender: 'other',
      },
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'invalid_request',
      fields: ['phone', 'gender', 'birthDate'],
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
      body: { firstName: 'Ada', gender: null },
    })
    expect(response.status).toBe(200)
    const { customer: updated } = await response.json<CustomerBody>()
    expect(updated).toMatchObject({
      firstName: 'Ada',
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
      ['PATCH', '/api/customers/999', { firstName: 'Ada' }],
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

// An order as it is in the database, with only what the figures need
const addOrder = (
  customerId: number,
  values: {
    status?: string
    total?: number
    returned?: number
    currency?: string
    daysAgo?: number
    city?: string
  } = {},
) =>
  env.DB.prepare(
    `INSERT INTO orders (customer_id, status, payment_method, email, first_name, last_name, country, city, shipping_names, currency, vat_rate, items_total, shipping_price, payment_fee, total, returned_total, return_days, search, city_search, created_at)
     VALUES (?, ?, 'card', 'a@example.com', 'Al', 'Bo', 'BG', ?, '{}', ?, 2000, 0, 0, 0, ?, ?, 15, '', ?, ?)`,
  )
    .bind(
      customerId,
      values.status ?? 'delivered',
      values.city ?? 'Varna',
      values.currency ?? 'EUR',
      values.total ?? 5000,
      values.returned ?? 0,
      toSearch(values.city ?? 'Varna'),
      new Date(Date.now() - (values.daysAgo ?? 1) * 86_400_000).toISOString(),
    )
    .run()

describe('the figures and segments of customers', () => {
  const read = async (cookie: string, id: number) => {
    const response = await send('GET', `/api/customers/${id}`, { cookie })
    return (await response.json<CustomerBody>()).customer
  }

  it('count only what the customer kept, in the currency of the shop', async () => {
    const cookie = await signInAsAdmin()
    const { id } = await createCustomer()
    await addOrder(id, { total: 5000, daysAgo: 9 })
    await addOrder(id, { total: 8001, returned: 2000, daysAgo: 5 })
    await addOrder(id, { total: 9000, currency: 'USD', daysAgo: 3 })
    await addOrder(id, { total: 70000, status: 'cancelled' })
    await addOrder(id, { total: 70000, returned: 65000, status: 'returned' })
    const customer = await read(cookie, id)
    expect(customer).toMatchObject({
      orderCount: 3,
      spent: 11001,
      averageOrder: 5501,
      segment: 'regular',
    })
    const age = Date.now() - Date.parse(String(customer.lastOrderAt))
    expect(Math.round(age / 86_400_000)).toBe(3)
  })

  it('put each customer in one segment, and filter and sort by it', async () => {
    const cookie = await signInAsAdmin()
    const orders: Record<string, Array<Parameters<typeof addOrder>[1]>> = {
      no_orders: [{ status: 'cancelled' }],
      new: [{ daysAgo: 179 }],
      regular: [{ total: 49_999 }, { total: 50_000 }],
      vip: [{ total: 50_000 }, { total: 50_000 }],
      // However much it was
      lapsed: [{ total: 900_000, daysAgo: 181 }],
    }
    for (const [segment, list] of Object.entries(orders)) {
      const { id } = await createCustomer({ email: `${segment}@example.com` })
      for (const order of list) await addOrder(id, order)
    }
    for (const segment of Object.keys(orders)) {
      const response = await send('GET', `/api/customers?segment=${segment}`, {
        cookie,
      })
      const body = await response.json<ListBody>()
      expect(body.total, segment).toBe(1)
      expect(body.data[0]).toMatchObject({
        email: `${segment}@example.com`,
        segment,
      })
    }
    const sorted = await send('GET', '/api/customers?sort=spent&order=desc', {
      cookie,
    })
    expect(
      (await sorted.json<ListBody>()).data.map((one) => one.segment),
    ).toEqual(['lapsed', 'vip', 'regular', 'new', 'no_orders'])
  })

  it('tell guests, who show the city of the last order, and the consents', async () => {
    const cookie = await signInAsAdmin()
    const guest = await createCustomer({
      email: 'guest@example.com',
      registeredAt: null,
      marketingConsentAt: '2026-05-01T00:00:00.000Z',
    })
    await addOrder(guest.id, { city: 'Ruse' })
    await addOrder(guest.id, { city: 'Varna', status: 'cancelled' })
    await createCustomer()

    const emails = async (query: string) => {
      const response = await send('GET', `/api/customers${query}`, { cookie })
      return (await response.json<ListBody>()).data.map((one) => one.email)
    }
    expect(await emails('?type=guest')).toEqual(['guest@example.com'])
    expect(await emails('?type=registered')).toEqual(['grace@example.com'])
    expect(await emails('?marketingConsent=true')).toEqual([
      'guest@example.com',
    ])
    expect(await emails('?marketingConsent=false')).toEqual([
      'grace@example.com',
    ])
    expect(await emails('?q=varna')).toEqual(['guest@example.com'])
    expect(await read(cookie, guest.id)).toMatchObject({
      country: 'BG',
      city: 'Varna',
      registeredAt: null,
      addresses: [],
    })
  })
})

describe('the addresses of a customer', () => {
  const patch = async (cookie: string, id: number, body: object) => {
    const response = await send('PATCH', `/api/customers/${id}`, {
      cookie,
      body,
    })
    return {
      status: response.status,
      ...(await response.json<{
        fields?: Array<string>
        customer: CustomerBody['customer'] & {
          addresses: Array<typeof newAddress & { id: number }>
        }
      }>()),
    }
  }

  it('are sent whole: changed, added and left out', async () => {
    const cookie = await signInAsAdmin()
    const { id } = await createCustomer()
    const first = await patch(cookie, id, {
      addresses: [
        newAddress,
        { ...newAddress, city: 'Oslo', isDefault: false },
      ],
    })
    expect(first.status).toBe(200)
    expect(first.customer).toMatchObject({ country: 'IE', city: 'Cork' })
    const [cork, oslo] = first.customer.addresses
    expect(cork).toMatchObject({ phone: null, isDefault: true })

    const second = await patch(cookie, id, {
      addresses: [
        { ...oslo, isDefault: true },
        { ...newAddress, city: 'Rome', isDefault: false },
      ],
    })
    expect(second.customer.city).toBe('Oslo')
    expect(
      second.customer.addresses.map(({ id: key, city }) => [key, city]),
    ).toEqual([
      [oslo.id, 'Oslo'],
      [expect.any(Number), 'Rome'],
    ])
    // Another change leaves them
    const third = await patch(cookie, id, { firstName: 'Ada' })
    expect(third.customer.addresses).toEqual(second.customer.addresses)
    expect((await patch(cookie, id, { addresses: [] })).customer).toMatchObject(
      { addresses: [], city: null },
    )
  })

  it('have one default, and belong to the customer', async () => {
    const cookie = await signInAsAdmin()
    const { id } = await createCustomer()
    const other = await createCustomer({ email: 'other@example.com' })
    const foreign = await createAddress({ customerId: other.id })
    for (const [addresses, field] of [
      [[{ ...newAddress, isDefault: false }], 'addresses'],
      [[newAddress, newAddress], 'addresses'],
      [[{ ...newAddress, country: 'XX' }], 'addresses.0.country'],
      [[{ ...newAddress, id: foreign.id }], 'addresses.0.id'],
    ] as const) {
      const result = await patch(cookie, id, { addresses })
      expect(result.status).toBe(400)
      expect(result.fields).toEqual([field])
    }
    const guest = await createCustomer({
      email: 'guest@example.com',
      registeredAt: null,
    })
    expect(
      (await patch(cookie, guest.id, { addresses: [newAddress] })).fields,
    ).toEqual(['addresses'])
  })

  it('go with the customer', async () => {
    const cookie = await signInAsAdmin()
    const { id } = await createCustomer()
    await createAddress({ customerId: id })
    await send('DELETE', `/api/customers/${id}`, { cookie })
    const left = await env.DB.prepare(
      'SELECT count(*) AS n FROM customer_addresses',
    ).first('n')
    expect(left).toBe(0)
  })
})

describe('registering and the consent', () => {
  it('makes a guest registered, with the same id and orders', async () => {
    const cookie = await signInAsAdmin()
    const guest = await createCustomer({
      email: 'lena.marsh@example.com',
      registeredAt: null,
    })
    await addOrder(guest.id)
    const body = { ...newCustomer, addresses: [newAddress] }
    const response = await send('POST', '/api/customers', { cookie, body })
    expect(response.status).toBe(201)
    const { customer } = await response.json<CustomerBody>()
    expect(customer).toMatchObject({
      id: guest.id,
      firstName: 'Lena',
      orderCount: 1,
      registeredAt: expect.any(String),
      addresses: [{ city: 'Cork' }],
    })
    const again = await send('POST', '/api/customers', { cookie, body })
    expect(again.status).toBe(409)
  })

  it('does not bring back a deactivated guest', async () => {
    const cookie = await signInAsAdmin()
    await createCustomer({
      email: 'lena.marsh@example.com',
      registeredAt: null,
      isActive: false,
    })
    const response = await send('POST', '/api/customers', {
      cookie,
      body: newCustomer,
    })
    expect(response.status).toBe(409)
  })

  it('lets the panel take a consent back, but not give one', async () => {
    const cookie = await signInAsAdmin()
    const created = await send('POST', '/api/customers', {
      cookie,
      body: { ...newCustomer, marketingConsent: true },
    })
    const { customer } = await created.json<CustomerBody>()
    expect(customer.marketingConsentAt).toEqual(expect.any(String))

    const path = `/api/customers/${customer.id}`
    const off = await send('PATCH', path, {
      cookie,
      body: { marketingConsent: false },
    })
    expect(
      (await off.json<CustomerBody>()).customer.marketingConsentAt,
    ).toBeNull()
    const on = await send('PATCH', path, {
      cookie,
      body: { marketingConsent: true },
    })
    expect(on.status).toBe(400)
  })
})
