import { beforeEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import {
  createCustomer,
  createLanguages,
  createProduct,
  send,
  signInAs,
} from './helpers'

type Item = {
  id: number
  variantId: number | null
  productId: number | null
  name: string
  price: number
  quantity: number
  returnedQuantity: number
}
type Order = {
  id: number
  version: number
  status: string
  paymentStatus: string
  shippingName: string
  itemsTotal: number
  shippingPrice: number
  paymentFee: number
  total: number
  customerId: number
  returnedTotal: number
  paidTotal: number
  refundedTotal: number
  balance: number
  note: string | null
  city: string
  currency: string
  vatRate: number
  deliveredAt: string | null
  returnUntil: string | null
  isCompleted: boolean
  items: Array<Item>
  events: Array<{ type: string; userName: string | null; details: unknown }>
}
type Answer = { order: Order; error?: string; fields?: Array<string> }

let cookie: string
let customerId: number
let methodId: number
// Three sizes of one product, with 5, 5 and 1 in stock
let sizes: Array<number>

const call = async (method: string, path: string, body?: unknown) => {
  const response = await send(method, `/api/orders${path}`, { cookie, body })
  return {
    status: response.status,
    ...(await response.json<Answer>().catch(() => ({}) as Answer)),
  }
}

const stocks = async () =>
  (
    await env.DB.prepare('SELECT stock FROM product_variants ORDER BY id').all<{
      stock: number
    }>()
  ).results.map(({ stock }) => stock)

const body = (more: object = {}) => ({
  customerId,
  shippingMethodId: methodId,
  paymentMethod: 'card',
  firstName: 'Grace',
  lastName: 'Hopper',
  country: 'BG',
  city: 'София',
  address: '1 Test Street',
  items: sizes.map((variantId) => ({ variantId, quantity: 1 })),
  ...more,
})
const create = async (more: object = {}) => {
  const { status, order } = await call('POST', '', body(more))
  expect(status).toBe(201)
  return order
}
const moveTo = async (id: number, ...statuses: Array<string>) => {
  for (const status of statuses) {
    expect((await call('POST', `/${id}/status`, { status })).status).toBe(200)
  }
}

beforeEach(async () => {
  // May do everything with orders
  cookie = (await signInAs('manager')).cookie
  await createLanguages()
  customerId = (await createCustomer()).id
  await createProduct({
    price: 10000,
    translations: { en: { name: 'Tempo' }, bg: { name: 'Темпо' } },
    variants: [
      { size: '42', sku: 'T-42', stock: 5 },
      { size: '43', sku: 'T-43', stock: 5 },
      { size: '44', sku: 'T-44', stock: 1 },
    ],
  })
  sizes = (
    await env.DB.prepare('SELECT id FROM product_variants ORDER BY id').all<{
      id: number
    }>()
  ).results.map(({ id }) => id)
  await env.DB.batch([
    env.DB.prepare(
      'UPDATE settings SET card_active = 1, cash_on_delivery_fee = 150',
    ),
    env.DB.prepare(
      'INSERT INTO shipping_methods (id, price, free_from) VALUES (1, 590, 100000), (2, 390, 20000)',
    ),
    env.DB.prepare(
      "INSERT INTO shipping_method_translations (method_id, language, name) VALUES (1, 'en', 'Home'), (1, 'bg', 'До адрес'), (2, 'en', 'Office')",
    ),
  ])
  methodId = 1
})

describe('POST /api/orders by email', () => {
  const customersNow = async () =>
    (
      await env.DB.prepare(
        'SELECT id, email, registered_at, marketing_consent_at FROM customers ORDER BY id',
      ).all<{
        id: number
        email: string
        registered_at: string | null
        marketing_consent_at: string | null
      }>()
    ).results
  const guest = { customerId: undefined, email: 'New.Guest@example.com' }

  it('makes a guest once, and keeps the postal code', async () => {
    const first = await create({ ...guest, postalCode: '1000' })
    expect(first).toMatchObject({
      email: 'new.guest@example.com',
      postalCode: '1000',
    })
    const second = await create({
      ...guest,
      marketingConsent: true,
      items: [{ variantId: sizes[0], quantity: 1 }],
    })
    // Not ticked this time, which takes nothing back
    await create({ ...guest, items: [{ variantId: sizes[0], quantity: 1 }] })
    const [, added, ...more] = await customersNow()
    expect(more).toEqual([])
    expect(added).toMatchObject({
      id: first.customerId,
      email: 'new.guest@example.com',
      registered_at: null,
      marketing_consent_at: expect.any(String),
    })
    expect(second.customerId).toBe(first.customerId)
  })

  it('goes to the customer who has the email', async () => {
    const order = await create({ ...guest, email: 'grace@example.com' })
    expect(order.customerId).toBe(customerId)
    expect(await customersNow()).toHaveLength(1)
  })

  it('refuses a deactivated customer, and both or none of the two', async () => {
    await env.DB.prepare('UPDATE customers SET is_active = 0').run()
    for (const [more, field] of [
      [{ ...guest, email: 'grace@example.com' }, 'email'],
      [{ email: 'grace@example.com' }, 'customerId'],
      [{ customerId: undefined }, 'customerId'],
    ] as const) {
      const response = await send('POST', '/api/orders', {
        cookie,
        body: body(more),
      })
      expect(response.status).toBe(400)
      expect(await response.json()).toMatchObject({ fields: [field] })
    }
  })

  it('lets a guest be found by the name and the city, whatever their case', async () => {
    const find = async (q: string) => {
      const path = `/api/customers?q=${encodeURIComponent(q)}`
      const response = await send('GET', path, { cookie })
      return (await response.json<{ total: number }>()).total
    }
    const { id } = await create({ ...guest, firstName: 'Иван', city: 'Ямбол' })
    expect(await find('иван')).toBe(1)
    expect(await find('ямбол')).toBe(1)

    await call('PATCH', `/${id}`, { city: 'Шумен' })
    expect(await find('шумен')).toBe(1)
    expect(await find('ямбол')).toBe(0)
  })

  it('leaves no guest behind when there is no stock', async () => {
    const response = await send('POST', '/api/orders', {
      cookie,
      body: body({ ...guest, items: [{ variantId: sizes[2], quantity: 2 }] }),
    })
    expect(response.status).toBe(409)
    expect(await customersNow()).toHaveLength(1)
  })
})

describe('POST /api/orders', () => {
  it('works out the money, copies the names and takes the stock', async () => {
    const order = await create({
      paymentMethod: 'cash_on_delivery',
      // Prices from the client count for nothing
      total: 1,
    })
    expect(order).toMatchObject({
      status: 'new',
      paymentStatus: 'unpaid',
      shippingName: 'Home',
      itemsTotal: 30000,
      shippingPrice: 590,
      paymentFee: 150,
      total: 30740,
      balance: 30740,
      currency: 'EUR',
      vatRate: 2000,
    })
    expect(order.items.map(({ name, price }) => [name, price])).toEqual(
      Array(3).fill(['Tempo', 10000]),
    )
    expect(await stocks()).toEqual([4, 4, 0])

    const inBulgarian = await call('GET', `/${order.id}?lang=bg`)
    expect(inBulgarian.order.items[0].name).toBe('Темпо')
    expect(inBulgarian.order.shippingName).toBe('До адрес')
  })

  it('ships free from the total of the method', async () => {
    const order = await create({ shippingMethodId: 2 })
    expect(order.shippingPrice).toBe(0)
    // With no Bulgarian name, the default one
    const { order: shown } = await call('GET', `/${order.id}?lang=bg`)
    expect(shown.shippingName).toBe('Office')
  })

  it('refuses more than there is in stock, and changes nothing', async () => {
    const answer = await call(
      'POST',
      '',
      body({
        items: [
          { variantId: sizes[0], quantity: 1 },
          { variantId: sizes[2], quantity: 2 },
        ],
      }),
    )
    expect(answer).toMatchObject({
      status: 409,
      error: 'out_of_stock',
      fields: ['items.1.quantity'],
    })
    expect(await stocks()).toEqual([5, 5, 1])
  })

  it('sells the last piece once, also to two orders at the same time', async () => {
    const last = body({ items: [{ variantId: sizes[2], quantity: 1 }] })
    const answers = await Promise.all([
      call('POST', '', last),
      call('POST', '', last),
    ])
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409])
    expect(await stocks()).toEqual([5, 5, 0])
  })

  it('refuses what is missing, off or not on sale', async () => {
    await env.DB.batch([
      env.DB.prepare('UPDATE products SET is_active = 0'),
      env.DB.prepare('UPDATE settings SET card_active = 0'),
      env.DB.prepare('UPDATE shipping_methods SET is_active = 0'),
      env.DB.prepare('UPDATE customers SET is_active = 0'),
    ])
    const answer = await call(
      'POST',
      '',
      body({ items: [{ variantId: sizes[0], quantity: 1 }] }),
    )
    expect(answer.status).toBe(400)
    expect(answer.fields?.sort()).toEqual([
      'customerId',
      'items.0.variantId',
      'paymentMethod',
      'shippingMethodId',
    ])
  })

  it('refuses no items and the same one twice', async () => {
    const item = { variantId: sizes[0], quantity: 1 }
    expect((await call('POST', '', body({ items: [] }))).fields).toEqual([
      'items',
    ])
    expect(
      (await call('POST', '', body({ items: [item, item] }))).fields,
    ).toEqual(['items.1.variantId'])
  })
})

describe('PATCH /api/orders/:id', () => {
  it('changes the items of a new order, and the stock by the difference', async () => {
    const order = await create({
      items: [
        { variantId: sizes[0], quantity: 1 },
        { variantId: sizes[1], quantity: 1 },
      ],
    })
    // The price of a kept item stays as it was ordered
    await env.DB.prepare('UPDATE products SET price = 12000').run()

    const { status, order: changed } = await call('PATCH', `/${order.id}`, {
      items: [
        { id: order.items[0].id, quantity: 3 },
        { variantId: sizes[2], quantity: 1 },
      ],
      shippingMethodId: 2,
      city: 'Варна',
    })
    expect(status).toBe(200)
    expect(changed.items.map((item) => [item.price, item.quantity])).toEqual([
      [10000, 3],
      [12000, 1],
    ])
    expect(changed).toMatchObject({
      itemsTotal: 42000,
      shippingPrice: 0,
      total: 42000,
      city: 'Варна',
      shippingName: 'Office',
    })
    expect(await stocks()).toEqual([2, 5, 0])
  })

  it('refuses more than there is in stock, and changes nothing', async () => {
    const order = await create()
    const answer = await call('PATCH', `/${order.id}`, {
      items: [{ id: order.items[2].id, quantity: 2 }],
    })
    expect(answer).toMatchObject({ status: 409, error: 'out_of_stock' })
    expect(await stocks()).toEqual([4, 4, 0])
    expect((await call('GET', `/${order.id}`)).order.items).toHaveLength(3)
  })

  it('refuses items of another order and a variant it already has', async () => {
    const order = await create()
    const answer = await call('PATCH', `/${order.id}`, {
      items: [
        { id: 999, quantity: 1 },
        { variantId: sizes[0], quantity: 1 },
      ],
    })
    expect(answer.fields).toEqual(['items.0.id', 'items.1.variantId'])
  })

  it('changes only the note once the order is processed', async () => {
    const { id } = await create()
    await moveTo(id, 'processing')
    expect(await call('PATCH', `/${id}`, { city: 'Варна' })).toMatchObject({
      status: 409,
      error: 'order_locked',
    })
    const { order } = await call('PATCH', `/${id}`, { note: ' Call first ' })
    expect(order.note).toBe('Call first')
  })
})

describe('the status of an order', () => {
  it('moves only forward', async () => {
    const { id } = await create()
    expect(
      await call('POST', `/${id}/status`, { status: 'delivered' }),
    ).toMatchObject({ status: 409, error: 'status_not_allowed' })
    await moveTo(id, 'processing', 'packed', 'shipped', 'delivered')
    for (const status of ['new', 'cancelled', 'returned']) {
      expect((await call('POST', `/${id}/status`, { status })).status).toBe(409)
    }
  })

  it('puts the items of a cancelled order back in stock, once', async () => {
    const { id } = await create()
    const answers = await Promise.all([
      call('POST', `/${id}/status`, { status: 'cancelled' }),
      call('POST', `/${id}/status`, { status: 'cancelled' }),
    ])
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409])
    expect(await stocks()).toEqual([5, 5, 1])
  })
})

describe('returns and payments', () => {
  it('returns two of three sizes, and refunds them', async () => {
    const { id, items } = await create()
    const paid = await call('POST', `/${id}/payment`, { action: 'pay' })
    expect(paid.order).toMatchObject({ paymentStatus: 'paid', balance: 0 })
    await moveTo(id, 'processing', 'packed', 'shipped', 'delivered')

    const { order } = await call('POST', `/${id}/returns`, {
      items: items.slice(1).map((item) => ({ id: item.id, quantity: 1 })),
    })
    expect(order).toMatchObject({
      status: 'partially_returned',
      paymentStatus: 'paid',
      returnedTotal: 20000,
      balance: -20000,
    })
    expect(order.items.map((item) => item.returnedQuantity)).toEqual([0, 1, 1])
    expect(await stocks()).toEqual([4, 5, 1])

    const refund = await call('POST', `/${id}/payment`, { action: 'refund' })
    expect(refund.order).toMatchObject({
      paymentStatus: 'partially_refunded',
      refundedTotal: 20000,
      balance: 0,
    })
    expect(
      await call('POST', `/${id}/payment`, { action: 'refund' }),
    ).toMatchObject({ status: 409, error: 'nothing_due' })

    // The last one too: then the shipping is given back as well
    const last = await call('POST', `/${id}/returns`, {
      items: [{ id: items[0].id, quantity: 1 }],
    })
    expect(last.order).toMatchObject({ status: 'returned', balance: -10590 })
  })

  it('asks only for what was kept when the customer tries at the door', async () => {
    const { id, items } = await create({ paymentMethod: 'cash_on_delivery' })
    await moveTo(id, 'processing', 'packed', 'shipped')
    const { order } = await call('POST', `/${id}/returns`, {
      items: items.slice(1).map((item) => ({ id: item.id, quantity: 1 })),
    })
    expect(order.status).toBe('partially_returned')
    expect(order.deliveredAt).not.toBeNull()
    expect(order.balance).toBe(10740)
    const paid = await call('POST', `/${id}/payment`, { action: 'pay' })
    expect(paid.order).toMatchObject({
      paidTotal: 10740,
      paymentStatus: 'paid',
    })
  })

  it('refuses more than is left to return, and an order not yet sent', async () => {
    const { id, items } = await create()
    const one = { items: [{ id: items[0].id, quantity: 1 }] }
    expect((await call('POST', `/${id}/returns`, one)).error).toBe(
      'status_not_allowed',
    )
    await moveTo(id, 'processing', 'packed', 'shipped', 'delivered')
    expect((await call('POST', `/${id}/returns`, one)).status).toBe(200)
    expect(await call('POST', `/${id}/returns`, one)).toMatchObject({
      status: 400,
      fields: ['items.0.quantity'],
    })
  })
})

describe('GET /api/orders', () => {
  type List = { data: Array<{ id: number; itemCount: number }>; total: number }
  const list = async (query: string) =>
    (await send('GET', `/api/orders?${query}`, { cookie })).json<List>()

  beforeEach(async () => {
    const one = [{ variantId: sizes[0], quantity: 2 }]
    await create({ items: one, firstName: 'Иван', lastName: 'Петров' })
    const { id } = await create({ items: one })
    await call('POST', `/${id}/payment`, { action: 'pay' })
    await moveTo(id, 'processing')
    await env.DB.prepare(
      "UPDATE orders SET created_at = '2026-05-01T10:00:00.000Z' WHERE id = 1",
    ).run()
  })

  it('finds an order by its number and by the name, whatever its case', async () => {
    const ids = async (q: string) =>
      (await list(`q=${encodeURIComponent(q)}`)).data.map(({ id }) => id)
    expect(await ids('#2')).toEqual([2])
    expect(await ids('иван п')).toEqual([1])
    expect(await ids('grace@')).toEqual([1, 2])
  })

  it('filters, sorts and counts the pieces', async () => {
    expect(await list('sort=id&order=desc&limit=1')).toMatchObject({
      total: 2,
      data: [{ id: 2, itemCount: 2 }],
    })
    for (const query of [
      'status=processing',
      'paymentStatus=paid',
      'from=2026-06-01T00:00:00Z',
    ]) {
      expect((await list(query)).data.map(({ id }) => id)).toEqual([2])
    }
    expect((await list('to=2026-05-01T10:00:00.000Z')).total).toBe(0)
    expect((await list(`customerId=${customerId}`)).total).toBe(2)
  })

  it('filters by the payment, the shipping and the total', async () => {
    const { data } = await list('sort=id')
    const { total } = data[0] as unknown as { total: number }
    for (const [query, count] of [
      ['paymentMethod=card', 2],
      ['paymentMethod=bank_transfer', 0],
      [`shippingMethodId=${methodId}`, 2],
      [`shippingMethodId=${methodId + 1}`, 0],
      // Both ends are included
      [`minTotal=${total}&maxTotal=${total}`, 2],
      [`minTotal=${total + 1}`, 0],
      [`maxTotal=${total - 1}`, 0],
      ['maxTotal=0', 0],
    ] as const) {
      expect([query, (await list(query)).total]).toEqual([query, count])
    }
  })

  it('gives the filters to a role without the settings', async () => {
    const { order } = await call('GET', '/1')
    const { cookie: moderator } = await signInAs('moderator')
    const response = await send('GET', '/api/orders/filters?lang=en', {
      cookie: moderator,
    })
    expect(await response.json()).toEqual({
      // Only what a filter needs
      shippingMethods: [1, 2].map((id) => ({
        id,
        name: expect.any(String),
      })),
      discounts: [],
      maxTotal: order.total,
    })
  })
})

describe('what an order holds on to', () => {
  it('is deleted only when it is cancelled', async () => {
    const { id } = await create()
    expect((await call('DELETE', `/${id}`)).error).toBe('order_not_cancelled')
    await moveTo(id, 'cancelled')
    expect((await call('DELETE', `/${id}`)).status).toBe(204)
    expect((await call('GET', `/${id}`)).status).toBe(404)
  })

  it('stays once money was paid for it, also when it is given back', async () => {
    const { id } = await create()
    await call('POST', `/${id}/payment`, { action: 'pay' })
    await moveTo(id, 'cancelled')
    expect((await call('DELETE', `/${id}`)).error).toBe('has_payments')
    await call('POST', `/${id}/payment`, { action: 'refund' })
    expect((await call('DELETE', `/${id}`)).error).toBe('has_payments')
    expect((await call('GET', `/${id}`)).status).toBe(200)
  })

  it('keeps its customer, but not the product', async () => {
    const { id } = await create()
    const admin = (await signInAs('administrator')).cookie
    const customer = await send('DELETE', `/api/customers/${customerId}`, {
      cookie: admin,
    })
    expect(customer.status).toBe(409)
    expect(await customer.json()).toEqual({ error: 'has_orders', count: 1 })

    const deleted = await send('DELETE', '/api/products/1', { cookie: admin })
    expect(deleted.status).toBe(204)
    const { order } = await call('GET', `/${id}`)
    expect(order.items[0]).toMatchObject({
      name: 'Tempo',
      variantId: null,
      productId: null,
    })
    // Nothing to put back in stock
    await moveTo(id, 'cancelled')
  })

  it('keeps what was sold when an old product form is saved', async () => {
    await create()
    const response = await send('PATCH', '/api/products/1', {
      cookie,
      body: {
        variants: [
          // Loaded with 5, and 3 more came in
          { id: sizes[0], size: '42', sku: 'T-42', stock: 8, loadedStock: 5 },
          { id: sizes[1], size: '43', sku: 'T-43', stock: 5, loadedStock: 5 },
          // Without it, the stock is set as it is sent
          { id: sizes[2], size: '44', sku: 'T-44', stock: 9 },
        ],
      },
    })
    expect(response.status).toBe(200)
    expect(await stocks()).toEqual([7, 4, 9])
  })
})

describe('the history of an order', () => {
  it('has every change, who made it and what it was', async () => {
    const { id, items } = await create()
    await call('PATCH', `/${id}`, { note: 'Call first' })
    // Changes nothing, so it leaves no trace
    await call('PATCH', `/${id}`, {})
    await call('POST', `/${id}/payment`, { action: 'pay' })
    await moveTo(id, 'processing', 'packed', 'shipped', 'delivered')
    // Two returns, each with an entry of its own
    for (const item of items.slice(1)) {
      await call('POST', `/${id}/returns`, {
        items: [{ id: item.id, quantity: 1 }],
      })
    }
    await call('POST', `/${id}/payment`, { action: 'refund' })
    // Refused, so it leaves no trace either
    await call('POST', `/${id}/status`, { status: 'cancelled' })

    const { order } = await call('GET', `/${id}`)
    expect(order.events.map(({ type, details }) => [type, details])).toEqual([
      ['created', { amount: 30590 }],
      ['edited', { fields: ['note'] }],
      ['paid', { amount: 30590 }],
      ['processing', null],
      ['packed', null],
      ['shipped', null],
      ['delivered', null],
      ['returned', { amount: 10000, items: [{ sku: 'T-43', quantity: 1 }] }],
      ['returned', { amount: 10000, items: [{ sku: 'T-44', quantity: 1 }] }],
      ['refunded', { amount: 20000 }],
    ])
    expect(
      order.events.every(({ userName }) => userName === 'Ada Lovelace'),
    ).toBe(true)
  })

  it('keeps one entry when two people make the same change', async () => {
    const { id } = await create()
    await Promise.all([
      call('POST', `/${id}/status`, { status: 'processing' }),
      call('POST', `/${id}/status`, { status: 'processing' }),
    ])
    const { order } = await call('GET', `/${id}`)
    expect(order.events.map(({ type }) => type)).toEqual([
      'created',
      'processing',
    ])
  })

  it('leaves the refund to the accountant', async () => {
    const { id } = await create()
    await call('POST', `/${id}/payment`, { action: 'pay' })
    cookie = (await signInAs('moderator')).cookie
    await moveTo(id, 'cancelled')
    const refund = () => call('POST', `/${id}/payment`, { action: 'refund' })
    expect((await refund()).error).toBe('forbidden')

    cookie = (await signInAs('accountant')).cookie
    expect(
      (await call('POST', `/${id}/status`, { status: 'processing' })).error,
    ).toBe('forbidden')
    const { status, order } = await refund()
    expect(status).toBe(200)
    expect(order.balance).toBe(0)
  })

  it('keeps the name of a deleted user', async () => {
    const { id } = await create()
    await env.DB.prepare("DELETE FROM users WHERE role = 'manager'").run()
    cookie = (await signInAs('moderator')).cookie
    const { order } = await call('GET', `/${id}`)
    expect(order.events[0].userName).toBe('Ada Lovelace')
  })
})

describe('the time for a return', () => {
  const deliveredDaysAgo = (id: number, days: number) =>
    env.DB.prepare('UPDATE orders SET delivered_at = ? WHERE id = ?')
      .bind(new Date(Date.now() - days * 86_400_000).toISOString(), id)
      .run()

  it('is the one from the settings when the order was made', async () => {
    await env.DB.prepare('UPDATE settings SET return_days = 30').run()
    const { id, items } = await create()
    await env.DB.prepare('UPDATE settings SET return_days = 15').run()
    await call('POST', `/${id}/payment`, { action: 'pay' })
    await moveTo(id, 'processing', 'packed', 'shipped', 'delivered')
    const back = { items: [{ id: items[0].id, quantity: 1 }] }

    await deliveredDaysAgo(id, 29)
    expect((await call('GET', `/${id}`)).order.isCompleted).toBe(false)

    await deliveredDaysAgo(id, 31)
    expect((await call('GET', `/${id}`)).order.isCompleted).toBe(true)
    expect(await call('POST', `/${id}/returns`, back)).toMatchObject({
      status: 409,
      error: 'return_expired',
    })
  })

  it('splits the delivered orders in the list from the completed', async () => {
    const ids = async (status: string) =>
      (
        await (
          await send('GET', `/api/orders?sort=id&status=${status}`, { cookie })
        ).json<{ data: Array<{ id: number; isCompleted: boolean }> }>()
      ).data.map(({ id, isCompleted }) => [id, isCompleted])
    const one = [{ variantId: sizes[0], quantity: 1 }]
    const make = async (isPaid: boolean, days: number) => {
      const { id } = await create({ items: one })
      if (isPaid) await call('POST', `/${id}/payment`, { action: 'pay' })
      await moveTo(id, 'processing', 'packed', 'shipped', 'delivered')
      await deliveredDaysAgo(id, days)
      return id
    }
    const over = await make(true, 16)
    const recent = await make(true, 14)
    // Something is still owed
    const unpaid = await make(false, 16)

    expect(await ids('completed')).toEqual([[over, true]])
    expect(await ids('delivered')).toEqual([
      [recent, false],
      [unpaid, false],
    ])
  })
})

describe('a change made from an old version', () => {
  it('is refused by every action, and changes nothing', async () => {
    const { id, version, items } = await create()
    await call('PATCH', `/${id}`, { note: 'Call first' })
    const { order } = await call('GET', `/${id}`)
    expect(order.version).toBe(version + 1)

    const old = { version }
    const refused = { status: 409, error: 'order_changed' }
    for (const [method, path, change] of [
      ['PATCH', '', { note: 'Other' }],
      ['POST', '/status', { status: 'processing' }],
      ['POST', '/payment', { action: 'pay' }],
      ['POST', '/returns', { items: [{ id: items[0].id, quantity: 1 }] }],
    ] as const) {
      expect(
        await call(method, `/${id}${path}`, { ...change, ...old }),
      ).toMatchObject(refused)
    }
    expect((await call('GET', `/${id}`)).order).toEqual(order)

    const next = { version: order.version }
    const { order: paid } = await call('POST', `/${id}/payment`, {
      action: 'pay',
      ...next,
    })
    expect(paid.paymentStatus).toBe('paid')
  })

  it('is not listed as a changed field in the history', async () => {
    const { id, version } = await create()
    const { order } = await call('PATCH', `/${id}`, { note: 'Hi', version })
    expect(order.events.at(-1)?.details).toEqual({ fields: ['note'] })
  })
})
