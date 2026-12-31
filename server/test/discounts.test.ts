import { beforeEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import {
  createBrand,
  createCustomer,
  createLanguages,
  createProduct,
  send,
  signInAs,
} from './helpers'

type Discount = {
  id: number
  code: string
  status: string
  usedCount: number
  revenue: number
  value: number
  updatedAt: string
}
type Order = {
  id: number
  discountId: number | null
  discountCode: string | null
  discountTotal: number
  itemsTotal: number
  shippingPrice: number
  total: number
  returnedTotal: number
  balance: number
  customerId: number
  items: Array<{ id: number }>
}
type Answer = {
  discount: Discount
  order: Order
  data: Array<Discount & { discountCode: string | null }>
  discounts: Array<{ id: number; code: string }>
  total: number
  error?: string
  reason?: string
  fields?: Array<string>
  count?: number
}

let cookie: string
let customerId: number
let variantIds: Array<number>

const call = async (method: string, path: string, body?: unknown) => {
  const response = await send(method, `/api${path}`, { cookie, body })
  return {
    status: response.status,
    ...(await response.json<Answer>().catch(() => ({}) as Answer)),
  }
}

const add = async (more: object = {}) => {
  const { status, discount } = await call('POST', '/discounts', {
    code: 'SALE10',
    type: 'percent',
    value: 10,
    ...more,
  })
  expect(status).toBe(201)
  return discount
}
const read = async (id: number) =>
  (await call('GET', `/discounts/${id}`)).discount

// Two products at 30.00 and 70.00, so 100.00 for one of each
const order = (more: object = {}) =>
  call('POST', '/orders', {
    customerId,
    discountCode: 'SALE10',
    shippingMethodId: 1,
    paymentMethod: 'card',
    firstName: 'Grace',
    lastName: 'Hopper',
    country: 'BG',
    city: 'София',
    items: variantIds.map((variantId) => ({ variantId, quantity: 1 })),
    ...more,
  })
const ordered = async (more: object = {}) => {
  const answer = await order(more)
  expect(answer.status).toBe(201)
  return answer.order
}
const move = async (id: number, ...statuses: Array<string>) => {
  for (const status of statuses) {
    const answer = await call('POST', `/orders/${id}/status`, { status })
    expect(answer.status).toBe(200)
  }
}

const DAY = 24 * 60 * 60 * 1000
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString()

beforeEach(async () => {
  cookie = (await signInAs('administrator')).cookie
  await createLanguages()
  customerId = (await createCustomer()).id
  for (const [sku, price] of [
    ['A-1', 3000],
    ['B-1', 7000],
  ] as const) {
    await createProduct({
      brandId: (await createBrand({ name: sku })).id,
      price,
      variants: [{ size: null, sku, stock: 50 }],
    })
  }
  variantIds = (
    await env.DB.prepare('SELECT id FROM product_variants ORDER BY id').all<{
      id: number
    }>()
  ).results.map(({ id }) => id)
  await env.DB.batch([
    env.DB.prepare('UPDATE settings SET card_active = 1'),
    env.DB.prepare(
      'INSERT INTO shipping_methods (id, price, free_from) VALUES (1, 500, 10000)',
    ),
    env.DB.prepare(
      "INSERT INTO shipping_method_translations (method_id, language, name) VALUES (1, 'en', 'Home')",
    ),
  ])
})

describe('/api/discounts', () => {
  it('adds one with the code in upper case, for everyone and with no limits', async () => {
    expect(await add({ code: ' sale10 ', usedCount: 9 })).toMatchObject({
      code: 'SALE10',
      segments: [],
      minTotal: null,
      startsAt: null,
      endsAt: null,
      maxUses: null,
      oncePerCustomer: false,
      isActive: true,
      status: 'active',
      usedCount: 0,
      revenue: 0,
    })
  })

  it('refuses a taken code, whatever its case', async () => {
    await add()
    const second = await add({ code: 'OTHER' })
    expect(
      await call('POST', '/discounts', {
        code: 'Sale10',
        type: 'amount',
        value: 500,
      }),
    ).toMatchObject({ status: 409, error: 'code_taken' })
    expect(
      await call('PATCH', `/discounts/${second.id}`, { code: 'sale10' }),
    ).toMatchObject({ status: 409, error: 'code_taken' })
  })

  it('refuses wrong values, also when a change makes them wrong', async () => {
    const wrong = async (more: object) =>
      (
        await call('POST', '/discounts', {
          code: 'NEW',
          type: 'percent',
          value: 10,
          ...more,
        })
      ).fields
    expect(await wrong({ code: 'ЛЯТО' })).toEqual(['code'])
    expect(await wrong({ value: 101 })).toEqual(['value'])
    expect(await wrong({ value: 0 })).toEqual(['value'])
    expect(await wrong({ segments: ['rich'] })).toEqual(['segments.0'])
    expect(
      await wrong({ startsAt: daysFromNow(2), endsAt: daysFromNow(1) }),
    ).toEqual(['endsAt'])

    const { id } = await add({
      type: 'amount',
      value: 500,
      startsAt: daysFromNow(2),
    })
    const change = async (body: object) =>
      (await call('PATCH', `/discounts/${id}`, body)).fields
    expect(await change({ type: 'percent' })).toEqual(['value'])
    expect(await change({ endsAt: daysFromNow(1) })).toEqual(['endsAt'])
    expect(await change({ type: 'percent', value: 5 })).toBeUndefined()
  })

  it('filters by the status, searches and sorts', async () => {
    await add({ code: 'OFF', isActive: false, endsAt: daysFromNow(-1) })
    await add({ code: 'OLD', endsAt: daysFromNow(-1) })
    await add({ code: 'SOON', startsAt: daysFromNow(1) })
    await add({ code: 'ONCE', maxUses: 1, description: 'Autumn' })
    await add({ code: 'NOW', startsAt: daysFromNow(-1), maxUses: 5 })
    await ordered({ discountCode: 'ONCE' })
    await ordered({ discountCode: 'NOW' })

    // The filter in SQL and the status that is sent agree
    for (const [status, code] of [
      ['inactive', 'OFF'],
      ['expired', 'OLD'],
      ['scheduled', 'SOON'],
      ['used_up', 'ONCE'],
      ['active', 'NOW'],
    ]) {
      const { data, total } = await call('GET', `/discounts?status=${status}`)
      expect(data.map((one) => [one.code, one.status])).toEqual([
        [code, status],
      ])
      expect(total).toBe(1)
    }
    const codes = async (query: string) =>
      (await call('GET', `/discounts?${query}`)).data.map(({ code }) => code)
    expect(await codes('q=autumn')).toEqual(['ONCE'])
    expect((await codes('sort=revenue&order=desc')).slice(0, 2)).toEqual([
      'NOW',
      'ONCE',
    ])
  })

  it('deletes only one without orders', async () => {
    const { id } = await add()
    await ordered()
    expect(await call('DELETE', `/discounts/${id}`)).toMatchObject({
      status: 409,
      error: 'has_orders',
      count: 1,
    })
    const unused = await add({ code: 'UNUSED' })
    expect((await call('DELETE', `/discounts/${unused.id}`)).status).toBe(204)
    expect((await call('GET', `/discounts/${unused.id}`)).status).toBe(404)
  })
})

describe('an order with a code', () => {
  it('takes it off the items, counts the use and shows what it brought', async () => {
    const discount = await add()
    // 100.00 of items ship free, also when the code takes them below it
    expect(await ordered({ discountCode: ' sale10' })).toMatchObject({
      discountId: discount.id,
      discountCode: 'SALE10',
      itemsTotal: 10000,
      discountTotal: 1000,
      shippingPrice: 0,
      total: 9000,
      balance: 9000,
    })
    expect(await read(discount.id)).toMatchObject({
      usedCount: 1,
      revenue: 9000,
      updatedAt: discount.updatedAt,
    })
    await ordered({ discountCode: null })
    const { data } = await call('GET', `/orders?discountId=${discount.id}`)
    expect(data.map(({ discountCode }) => discountCode)).toEqual(['SALE10'])
    // The choices of the filter in the list of orders
    expect((await call('GET', '/orders/filters')).discounts).toEqual([
      { id: discount.id, code: discount.code },
    ])
  })

  it('never takes more than the items cost', async () => {
    await add({ type: 'amount', value: 50000 })
    expect(
      await ordered({ items: [{ variantId: variantIds[0], quantity: 1 }] }),
    ).toMatchObject({ discountTotal: 3000, shippingPrice: 500, total: 500 })
  })

  it('says why a code is refused, and changes nothing', async () => {
    await add({ code: 'OFF', isActive: false })
    await add({ code: 'OLD', endsAt: daysFromNow(-1) })
    await add({ code: 'SOON', startsAt: daysFromNow(1) })
    await add({ code: 'BIG', minTotal: 10001 })
    await add({ code: 'VIP', segments: ['vip'] })
    for (const [discountCode, reason] of [
      ['NONE', 'unknown'],
      ['OFF', 'unknown'],
      ['OLD', 'expired'],
      ['SOON', 'scheduled'],
      ['BIG', 'min_total'],
      ['VIP', 'segment'],
    ]) {
      expect(await order({ discountCode })).toMatchObject({
        status: 409,
        error: 'discount_refused',
        reason,
      })
    }
    expect((await call('GET', '/orders')).total).toBe(0)
  })

  it('goes by the segment before the order, also for a guest', async () => {
    await add({ segments: ['no_orders'] })
    const guest = { customerId: undefined, email: 'guest@example.com' }
    await ordered()
    await ordered(guest)
    expect((await order()).reason).toBe('segment')
    expect((await order(guest)).reason).toBe('segment')
  })

  it('works once per customer, and again after a cancelled order', async () => {
    const { id } = await add({ oncePerCustomer: true })
    const first = await ordered()
    expect((await order()).reason).toBe('already_used')
    await ordered({ customerId: undefined, email: 'other@example.com' })

    await move(first.id, 'cancelled')
    expect(await read(id)).toMatchObject({ usedCount: 1, revenue: 9000 })
    await ordered()
    expect((await read(id)).usedCount).toBe(2)
  })

  it('has its last use once, also for two orders at the same time', async () => {
    const { id } = await add({ maxUses: 1 })
    const answers = await Promise.all([order(), order()])
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409])
    expect(answers.find(({ status }) => status === 409)?.reason).toBe('used_up')
    expect((await read(id)).usedCount).toBe(1)
    expect((await call('GET', '/orders')).total).toBe(1)
    // Nothing left the stock for the refused one
    const { results } = await env.DB.prepare(
      'SELECT stock FROM product_variants',
    ).all()
    expect(results).toEqual([{ stock: 49 }, { stock: 49 }])
  })

  it('is used once by one customer who sends two orders at the same time', async () => {
    const { id } = await add({ oncePerCustomer: true })
    const guest = { customerId: undefined, email: 'guest@example.com' }
    const answers = await Promise.all([order(guest), order(guest)])
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409])
    expect(answers.find(({ status }) => status === 409)?.reason).toBe(
      'already_used',
    )
    expect((await read(id)).usedCount).toBe(1)
  })

  it('cannot be limited to fewer uses than it has', async () => {
    const { id } = await add()
    await ordered()
    await ordered()
    expect(
      (await call('PATCH', `/discounts/${id}`, { maxUses: 1 })).fields,
    ).toEqual(['maxUses'])
    expect(
      (await call('PATCH', `/discounts/${id}`, { maxUses: 2 })).discount.status,
    ).toBe('used_up')
  })

  it('keeps its terms when the discount changes later', async () => {
    const { id } = await add()
    const { id: orderId, items } = await ordered()
    await call('PATCH', `/discounts/${id}`, { value: 50, isActive: false })
    const { order: edited } = await call('PATCH', `/orders/${orderId}`, {
      items: [{ id: items[0].id, quantity: 2 }],
    })
    expect(edited).toMatchObject({
      itemsTotal: 6000,
      discountTotal: 600,
      shippingPrice: 500,
      total: 5900,
    })
  })

  it('gives back what was paid for the returned items, and no more', async () => {
    const { id } = await add()
    const { id: orderId, items } = await ordered()
    await call('POST', `/orders/${orderId}/payment`, { action: 'pay' })
    await move(orderId, 'processing', 'packed', 'shipped', 'delivered')
    const giveBack = async (item: { id: number }) =>
      (
        await call('POST', `/orders/${orderId}/returns`, {
          items: [{ id: item.id, quantity: 1 }],
        })
      ).order
    // 30.00 less 10%
    expect(await giveBack(items[0])).toMatchObject({
      returnedTotal: 2700,
      balance: -2700,
    })
    expect((await read(id)).revenue).toBe(6300)
    expect(await giveBack(items[1])).toMatchObject({
      returnedTotal: 9000,
      balance: -9000,
    })
    // A returned order still used the code
    expect(await read(id)).toMatchObject({ usedCount: 1, revenue: 0 })
  })
})
