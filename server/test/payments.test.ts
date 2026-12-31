import { beforeEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { createCustomer, send, signInAs } from './helpers'

type Payment = {
  id: number
  orderId: number
  type: string
  amount: number
  vat: number
  userName: string | null
  createdAt: string
}
type Answer = {
  data: Array<Payment>
  total: number
  totals: Array<object>
  error?: string
  count?: number
  fields?: Array<string>
}

let cookie: string

const get = async (path = '') => {
  const response = await send('GET', `/api/payments${path}`, { cookie })
  return { status: response.status, ...(await response.json<Answer>()) }
}

// Straight into the database, as the journal only reads the history
const addOrder = (id: number, more: Record<string, unknown> = {}) => {
  const row = {
    id,
    customer_id: 1,
    status: 'delivered',
    payment_method: 'card',
    payment_status: 'paid',
    email: 'grace@example.com',
    first_name: 'Grace',
    last_name: 'Hopper',
    search: 'grace hopper grace@example.com',
    country: 'BG',
    city: 'София',
    shipping_names: '{"en":"Home"}',
    currency: 'EUR',
    vat_rate: 2000,
    return_days: 15,
    items_total: 4990,
    shipping_price: 0,
    payment_fee: 0,
    total: 4990,
    ...more,
  }
  return env.DB.prepare(
    `INSERT INTO orders (${Object.keys(row).join()}) VALUES (${Object.keys(row)
      .map(() => '?')
      .join()})`,
  ).bind(...Object.values(row))
}
const addEvent = (
  orderId: number,
  type: string,
  createdAt: string,
  amount: number,
  userName: string | null = null,
) =>
  env.DB.prepare(
    'INSERT INTO order_events (order_id, type, user_name, details, created_at) VALUES (?, ?, ?, ?, ?)',
  ).bind(orderId, type, userName, JSON.stringify({ amount }), createdAt)

beforeEach(async () => {
  cookie = (await signInAs('accountant')).cookie
  await createCustomer()
  await env.DB.batch([
    addOrder(1),
    addOrder(2, {
      payment_method: 'bank_transfer',
      vat_rate: 900,
      first_name: 'Елена',
      last_name: 'Петрова',
      search: 'елена петрова elena@example.com',
    }),
    addOrder(3, { currency: 'USD' }),
    addEvent(1, 'created', '2026-11-01T08:00:00.000Z', 4990),
    addEvent(1, 'paid', '2026-11-01T09:00:00.000Z', 4990),
    addEvent(1, 'returned', '2026-11-20T09:00:00.000Z', 1000),
    addEvent(1, 'refunded', '2026-12-02T09:00:00.000Z', 1000, 'Oliver Grant'),
    addEvent(2, 'paid', '2026-12-05T09:00:00.000Z', 10900, 'Oliver Grant'),
    addEvent(3, 'paid', '2026-12-06T09:00:00.000Z', 2000),
  ])
})

const amounts = ({ data }: Answer) => data.map(({ amount }) => amount)

describe('GET /api/payments', () => {
  it('lists only the events that move money', async () => {
    const answer = await get()
    expect(answer.total).toBe(4)
    expect(answer.data[1]).toEqual({
      id: expect.any(Number),
      orderId: 1,
      customerId: 1,
      firstName: 'Grace',
      lastName: 'Hopper',
      type: 'refunded',
      paymentMethod: 'card',
      amount: 1000,
      currency: 'EUR',
      vatRate: 2000,
      vat: 167,
      userName: 'Oliver Grant',
      createdAt: '2026-12-02T09:00:00.000Z',
    })
  })

  it('sums each currency by itself, with the VAT at the rate of each order', async () => {
    expect((await get()).totals).toEqual([
      {
        currency: 'EUR',
        received: 15890,
        refunded: 1000,
        net: 14890,
        // 8.32 less 1.67 at 20%, and 9.00 at 9%
        vat: 832 - 167 + 900,
      },
      { currency: 'USD', received: 2000, refunded: 0, net: 2000, vat: 333 },
    ])
  })

  it('sums all that matches and not only the page', async () => {
    const answer = await get('?limit=1&page=2')
    expect(answer.data).toHaveLength(1)
    expect(answer.total).toBe(4)
    expect(answer.totals[0]).toMatchObject({ received: 15890 })
  })

  it.each([
    ['?type=refunded', [1000]],
    ['?paymentMethod=bank_transfer', [10900]],
    ['?q=ПЕТРОВА', [10900]],
    ['?q=%231', [4990, 1000]],
    ['?from=2026-12-02T09:00:00Z&to=2026-12-05T09:00:00Z', [1000]],
    ['?sort=amount', [1000, 2000, 4990, 10900]],
    ['?sort=createdAt&order=desc', [2000, 10900, 1000, 4990]],
  ])('filters and sorts by %s', async (path, expected) => {
    const answer = await get(path)
    expect(amounts(answer)).toEqual(expected)
    expect(answer.total).toBe(expected.length)
  })

  it('is empty, with no totals, when nothing matches', async () => {
    expect(await get('?q=nobody')).toMatchObject({
      data: [],
      total: 0,
      totals: [],
    })
  })

  it('refuses a type that moves no money', async () => {
    expect(await get('?type=shipped')).toMatchObject({
      status: 400,
      fields: ['type'],
    })
  })

  it('reads the index of the payments', async () => {
    const { results } = await env.DB.prepare(
      "EXPLAIN QUERY PLAN SELECT id FROM order_events WHERE order_events.type IN ('paid', 'refunded') ORDER BY created_at",
    ).all<{ detail: string }>()
    expect(results[0].detail).toContain('order_events_payments_index')
  })
})

describe('GET /api/payments/export', () => {
  it('gives all that matches from the first to the last', async () => {
    expect(amounts(await get('/export'))).toEqual([4990, 1000, 10900, 2000])
    expect(amounts(await get('/export?type=refunded'))).toEqual([1000])
  })

  it('refuses more than one file takes, and does not cut it', async () => {
    await env.DB.prepare(
      `INSERT INTO order_events (order_id, type, details)
      WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 5000)
      SELECT 1, 'paid', '{"amount":1}' FROM n`,
    ).run()
    expect(await get('/export')).toMatchObject({
      status: 409,
      error: 'export_limit',
      count: 5000,
    })
  })
})
