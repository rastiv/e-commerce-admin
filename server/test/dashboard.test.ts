import { beforeEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { LOW_STOCK } from 'shopdesk-shared/stock'
import { getDb } from '../src/db'
import { orderItems, orders } from '../src/db/schema'
import {
  createCustomer,
  createLanguages,
  createProduct,
  send,
  signInAs,
} from './helpers'

type Sales = {
  columns: Array<{ start: string; sales: number; orderCount: number }>
  products: Array<{
    id: number
    name: string
    imageUrl: string | null
    quantity: number
    sales: number
  }>
  customers: Array<{ id: number; orderCount: number; sales: number }>
}

let cookie: string
let customerId: number

// Three days in Sofia, where a day starts at 22:00 UTC
const BOUNDS = [
  '2026-11-01T22:00:00.000Z',
  '2026-11-02T22:00:00.000Z',
  '2026-11-03T22:00:00.000Z',
  '2026-11-04T22:00:00.000Z',
]

const get = async <T>(path: string, as = cookie) => {
  const response = await send('GET', `/api${path}`, { cookie: as })
  expect(response.status).toBe(200)
  return response.json<T>()
}
const sales = (params: Record<string, string> = {}) =>
  get<Sales>(
    `/dashboard/sales?${new URLSearchParams({ bounds: BOUNDS.join(','), ...params })}`,
  )

const createOrder = async ({
  items = [],
  ...values
}: Partial<typeof orders.$inferInsert> & {
  items?: Array<
    Pick<typeof orderItems.$inferInsert, 'variantId' | 'price' | 'quantity'> & {
      returnedQuantity?: number
    }
  >
} = {}) => {
  const db = getDb(env.DB)
  const itemsTotal = values.itemsTotal ?? 10000
  const order = await db
    .insert(orders)
    .values({
      customerId,
      status: 'delivered',
      paymentMethod: 'card',
      email: 'grace@example.com',
      firstName: 'Grace',
      lastName: 'Hopper',
      country: 'BG',
      city: 'София',
      citySearch: 'софия',
      shippingNames: { en: 'Home' },
      currency: 'EUR',
      vatRate: 2000,
      itemsTotal,
      shippingPrice: 0,
      paymentFee: 0,
      total: itemsTotal - (values.discountTotal ?? 0),
      returnDays: 15,
      search: 'grace hopper',
      createdAt: '2026-11-02T10:00:00.000Z',
      ...values,
    })
    .returning()
    .get()
  if (items.length > 0) {
    await db.insert(orderItems).values(
      items.map((item) => ({
        orderId: order.id,
        names: { en: 'Old name' },
        sku: 'X',
        ...item,
      })),
    )
  }
  return order
}

const variantIds = async (productId: number) =>
  (
    await env.DB.prepare(
      'SELECT id FROM product_variants WHERE product_id = ? ORDER BY id',
    )
      .bind(productId)
      .all<{ id: number }>()
  ).results.map(({ id }) => id)

beforeEach(async () => {
  cookie = (await signInAs('administrator')).cookie
  await createLanguages()
  customerId = (await createCustomer()).id
})

describe('GET /api/dashboard/sales', () => {
  it('counts what the customers kept', async () => {
    // 100.00 of items and 5.00 for the shipping
    await createOrder({ shippingPrice: 500, total: 10500 })
    // 40.00 of 200.00 came back
    await createOrder({
      status: 'partially_returned',
      itemsTotal: 20000,
      returnedTotal: 4000,
    })
    // All of it came back, and this one never left
    await createOrder({ status: 'returned', returnedTotal: 10000 })
    await createOrder({ status: 'cancelled', itemsTotal: 99999 })
    // Not in the shop's currency
    await createOrder({ currency: 'GBP' })

    const { columns } = await sales()
    expect(columns[0]).toMatchObject({ sales: 10500 + 16000, orderCount: 2 })
  })

  it('has one column for each day, with the bounds as given', async () => {
    // The first moment is in, and the last one is out
    await createOrder({ createdAt: BOUNDS[0] })
    await createOrder({ createdAt: '2026-11-02T21:59:59.999Z' })
    await createOrder({ createdAt: '2026-11-04T21:59:59.999Z' })
    await createOrder({ createdAt: BOUNDS[3] })

    const { columns } = await sales()
    expect(columns).toEqual([
      { start: BOUNDS[0], sales: 20000, orderCount: 2 },
      { start: BOUNDS[1], sales: 0, orderCount: 0 },
      { start: BOUNDS[2], sales: 10000, orderCount: 1 },
    ])
  })

  it('lists the best-selling products by the pieces kept', async () => {
    const first = await createProduct({
      translations: { en: { name: 'Tempo' }, bg: { name: 'Темпо' } },
      variants: [
        { size: '42', sku: 'T-42', stock: 5 },
        { size: '43', sku: 'T-43', stock: 5 },
      ],
    })
    const second = await createProduct({
      categoryId: first.categoryId,
      brandId: first.brandId,
      translations: { en: { name: 'Bottle' } },
      variants: [{ size: null, sku: 'B', stock: 5 }],
    })
    const [size42, size43] = await variantIds(first.id)
    const [bottle] = await variantIds(second.id)
    await env.DB.prepare(
      "INSERT INTO product_images (product_id, key, position) VALUES (?, 'demo/side.svg', 1), (?, 'demo/main.svg', 0)",
    )
      .bind(first.id, first.id)
      .run()

    // 10% off, and one of the three pairs came back
    await createOrder({
      status: 'partially_returned',
      itemsTotal: 30000,
      discountTotal: 3000,
      returnedTotal: 9000,
      items: [
        { variantId: size42, price: 10000, quantity: 2, returnedQuantity: 1 },
        { variantId: size43, price: 10000, quantity: 1 },
      ],
    })
    await createOrder({
      itemsTotal: 4500,
      items: [
        { variantId: bottle, price: 1500, quantity: 3 },
        // Its product was deleted
        { variantId: null, price: 100, quantity: 9 },
      ],
    })
    await createOrder({
      status: 'cancelled',
      items: [{ variantId: size42, price: 10000, quantity: 9 }],
    })

    const { products } = await sales({ lang: 'bg' })
    expect(products).toEqual([
      // No Bulgarian name, so the default one
      {
        id: second.id,
        name: 'Bottle',
        imageUrl: null,
        quantity: 3,
        sales: 4500,
      },
      {
        id: first.id,
        name: 'Темпо',
        imageUrl: '/demo/main.svg',
        quantity: 2,
        sales: 18000,
      },
    ])
  })

  it('lists the best customers, five at most', async () => {
    const ids = [customerId]
    for (let i = 1; i < 6; i++) {
      ids.push((await createCustomer({ email: `c${i}@example.com` })).id)
    }
    for (const [index, id] of ids.entries()) {
      await createOrder({ customerId: id, itemsTotal: 1000 * (index + 1) })
    }
    await createOrder({ customerId: ids[1], itemsTotal: 9000 })

    const { customers } = await sales()
    expect(customers.map(({ id }) => id)).toEqual([
      ids[1],
      ids[5],
      ids[4],
      ids[3],
      ids[2],
    ])
    expect(customers[0]).toEqual({
      id: ids[1],
      firstName: 'Grace',
      lastName: 'Hopper',
      orderCount: 2,
      sales: 11000,
    })
  })

  it.each([
    ['no bounds', ''],
    ['one bound', `bounds=${BOUNDS[0]}`],
    ['bounds out of order', `bounds=${BOUNDS[1]},${BOUNDS[0]}`],
    ['no moment', 'bounds=today,tomorrow'],
    [
      'too many bounds',
      `bounds=${Array.from({ length: 41 }, (_, i) => new Date(i * 1000).toISOString()).join(',')}`,
    ],
  ])('refuses %s', async (_, query) => {
    const response = await send('GET', `/api/dashboard/sales?${query}`, {
      cookie,
    })
    expect(response.status).toBe(400)
  })
})

describe('GET /api/dashboard/tasks', () => {
  type Tasks = { orders: Record<string, number>; lowStock: number | null }

  it('counts the same as the lists it leads to', async () => {
    const product = await createProduct({
      variants: [
        { size: '42', sku: 'A', stock: LOW_STOCK - 1 },
        { size: '43', sku: 'B', stock: 1 },
      ],
    })
    await createProduct({
      categoryId: product.categoryId,
      brandId: product.brandId,
      // More in all, though not of each size
      variants: [
        { size: '42', sku: 'C', stock: LOW_STOCK },
        { size: '43', sku: 'D', stock: 1 },
      ],
    })
    await createOrder({ status: 'new' })
    await createOrder({ status: 'new' })
    await createOrder({ status: 'processing' })
    await createOrder({ status: 'packed' })
    // Paid: nothing is owed for the first, and all or a part for the others
    const paid = { paymentStatus: 'paid', paidTotal: 10000 } as const
    await createOrder(paid)
    await createOrder({ ...paid, status: 'cancelled' })
    await createOrder({
      ...paid,
      status: 'partially_returned',
      returnedTotal: 3000,
    })
    await createOrder({
      ...paid,
      status: 'returned',
      returnedTotal: 10000,
      refundedTotal: 10000,
      paymentStatus: 'refunded',
    })

    const tasks = await get<Tasks>('/dashboard/tasks')
    expect(tasks).toEqual({
      orders: { new: 2, processing: 1, packed: 1, refundDue: 2 },
      lowStock: 1,
    })

    const totalOf = async (path: string) =>
      (await get<{ total: number }>(path)).total
    expect(await totalOf('/orders?paymentStatus=refund_due')).toBe(2)
    expect(await totalOf('/products?lowStock=true')).toBe(1)
    expect(await totalOf('/products?lowStock=false')).toBe(1)
  })

  it('is all zeros in an empty shop', async () => {
    expect(await get<Tasks>('/dashboard/tasks')).toEqual({
      orders: { new: 0, processing: 0, packed: 0, refundDue: 0 },
      lowStock: 0,
    })
  })

  it('leaves the stock out for a role that may not see the products', async () => {
    const guest = (await signInAs('accountant')).cookie
    expect((await get<Tasks>('/dashboard/tasks', guest)).lowStock).toBeNull()
  })
})
