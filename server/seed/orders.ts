import { orderBalance, paymentStatusOf } from 'shopdesk-shared/orders'
import { seedCustomers } from './customers.ts'
import { seedProducts } from './products.ts'
import { createRandom } from './random.ts'
import { seedSettings } from './settings.ts'
import { seedShippingMethods } from './shipping-methods.ts'
import { seedUsers } from './users.ts'
import type {
  OrderEvent,
  OrderStatus,
  PaymentMethod,
} from 'shopdesk-shared/orders'

export const ORDER_COUNT = 1000

const HOUR = 60 * 60 * 1000
// The orders run up to the start of this day, which stands for today. The
// restore moves their dates by the days that have passed since
// (src/restore/statements.ts). The first one comes a few weeks after the
// shop's first products.
export const SEED_TODAY = '2026-12-30'
const END = Date.parse(SEED_TODAY)
const START = Date.parse('2026-02-01')

export type SeedOrderItem = {
  id: number
  orderId: number
  variantId: number
  names: Record<string, string>
  sku: string
  color: string | null
  size: string | null
  price: number
  quantity: number
  returnedQuantity: number
}

export type SeedOrderEvent = {
  id: number
  orderId: number
  type: OrderEvent
  userId: number | null
  userName: string | null
  details: object | null
  createdAt: string
}

const iso = (time: number) => new Date(time).toISOString()

export const generateOrders = (count = ORDER_COUNT, seed = 20261230) => {
  const random = createRandom(seed)
  const chance = (probability: number) => random() < probability
  const between = (min: number, max: number) => min + random() * (max - min)
  const pick = <T>(items: ReadonlyArray<T>): T =>
    items[Math.floor(random() * items.length)]

  // The shop grows, so there are more orders towards the end
  const times = Array.from(
    { length: count },
    () => START + (END - START) * random() ** 0.65,
  ).sort((a, b) => a - b)

  // Who works on the orders
  const staff = seedUsers.filter(
    (user) =>
      user.isActive && (user.role === 'employee' || user.role === 'manager'),
  )
  const events: Array<SeedOrderEvent> = []

  let itemId = 0
  const items: Array<SeedOrderItem> = []

  const orders = times.map((created, index) => {
    const id = index + 1
    // Only what the shop had by then. Some customers and products come
    // back more often than others.
    const favorite = <T>(list: Array<T>): T =>
      list[Math.floor(random() ** 1.7 * list.length)]
    const customer = favorite(
      seedCustomers.filter(
        (item) => item.isActive && Date.parse(item.createdAt) < created,
      ),
    )
    const onSale = seedProducts.filter(
      (item) => item.isActive && Date.parse(item.createdAt) < created,
    )

    const lines = new Map<number, SeedOrderItem>()
    const add = (
      product: (typeof seedProducts)[number],
      variant: (typeof seedProducts)[number]['variants'][number],
      quantity: number,
    ) => {
      if (lines.has(variant.id)) return
      lines.set(variant.id, {
        id: ++itemId,
        orderId: id,
        variantId: variant.id,
        // The default language, English, comes first
        names: Object.fromEntries(
          Object.entries(product.translations)
            .sort(([a], [b]) => Number(b === 'en') - Number(a === 'en'))
            .map(([language, { name }]) => [language, name]),
        ),
        sku: variant.sku,
        color: variant.color,
        size: variant.size,
        price: product.price,
        quantity,
        returnedQuantity: 0,
      })
    }

    // Some customers order three sizes of one product to try them, keep one
    // and return the others
    const first = favorite(onSale)
    const color = pick(first.variants).color
    const sizes = first.variants.filter((variant) => variant.color === color)
    const triesSizes = sizes.length >= 3 && chance(0.05)
    if (triesSizes) {
      const start = Math.floor(random() * (sizes.length - 2))
      for (const variant of sizes.slice(start, start + 3)) {
        add(first, variant, 1)
      }
    } else {
      add(first, pick(sizes), chance(0.1) ? 2 : 1)
      const more = pick([0, 0, 0, 1, 1, 2])
      for (let n = 0; n < more; n++) {
        const product = favorite(onSale)
        add(product, pick(product.variants), chance(0.12) ? 2 : 1)
      }
    }
    const own = [...lines.values()]

    const method = customer.address
      ? pick([...seedShippingMethods.slice(0, 2), seedShippingMethods[1]])
      : pick(seedShippingMethods.slice(0, 3))
    const paymentMethod: PaymentMethod = pick([
      'card',
      'card',
      'card',
      'card',
      'cash_on_delivery',
      'cash_on_delivery',
      'cash_on_delivery',
      'bank_transfer',
    ])
    const itemsTotal = own.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    )
    const shippingPrice =
      method.freeFrom !== null && itemsTotal >= method.freeFrom
        ? 0
        : method.price
    const paymentFee =
      paymentMethod === 'cash_on_delivery' ? seedSettings.cashOnDeliveryFee : 0

    const order = {
      status: 'new' as OrderStatus,
      total: itemsTotal + shippingPrice + paymentFee,
      returnedTotal: 0,
      paidTotal: 0,
      refundedTotal: 0,
    }
    const at: Record<
      | 'processed'
      | 'packed'
      | 'shipped'
      | 'delivered'
      | 'cancelled'
      | 'returned'
      | 'paid'
      | 'refunded',
      number | null
    > = {
      processed: null,
      packed: null,
      shipped: null,
      delivered: null,
      cancelled: null,
      returned: null,
      paid: null,
      refunded: null,
    }
    let updated = created
    // Only what has happened by the last day counts, so the latest orders
    // are still on their way
    // The customer orders and pays by card, and the staff does the rest
    const log = (type: OrderEvent, time: number, details: object | null) => {
      const isOwn =
        type === 'created' || (type === 'paid' && paymentMethod === 'card')
      const user = isOwn ? null : pick(staff)
      events.push({
        id: events.length + 1,
        orderId: id,
        type,
        userId: user?.id ?? null,
        userName: user ? `${user.firstName} ${user.lastName}` : null,
        details,
        createdAt: iso(time),
      })
    }
    log('created', created, { amount: order.total })
    const step = (
      name: keyof typeof at,
      time: number,
      change: () => object | void,
    ) => {
      if (time >= END) return false
      at[name] = time
      updated = Math.max(updated, time)
      const details = change() ?? null
      log(name === 'processed' ? 'processing' : name, time, details)
      return true
    }
    const pay = (time: number) =>
      step('paid', time, () => {
        const amount = orderBalance(order)
        order.paidTotal += amount
        return { amount }
      })
    const refund = (time: number) => {
      if (orderBalance(order) >= 0) return
      step('refunded', time, () => {
        const amount = -orderBalance(order)
        order.refundedTotal += amount
        return { amount }
      })
    }

    const willCancel = !triesSizes && chance(0.07)
    if (paymentMethod === 'card') pay(created + between(0.01, 0.1) * HOUR)
    if (paymentMethod === 'bank_transfer' && !willCancel) {
      pay(created + between(3, 40) * HOUR)
    }

    if (willCancel) {
      const time = created + between(1, 30) * HOUR
      const cancelled = step('cancelled', time, () => {
        order.status = 'cancelled'
      })
      if (cancelled) refund(time + between(1, 20) * HOUR)
    } else if (paymentMethod !== 'bank_transfer' || at.paid !== null) {
      const processed = (at.paid ?? created) + between(6, 44) * HOUR
      const packed = processed + between(2, 24) * HOUR
      const shipped = packed + between(2, 20) * HOUR
      const delivered = shipped + between(20, 60) * HOUR
      const arrived =
        step('processed', processed, () => {
          order.status = 'processing'
        }) &&
        step('packed', packed, () => {
          order.status = 'packed'
        }) &&
        step('shipped', shipped, () => {
          order.status = 'shipped'
        }) &&
        step('delivered', delivered, () => {
          order.status = 'delivered'
        })
      if (arrived) {
        if (paymentMethod === 'cash_on_delivery') pay(delivered)
        // Two of the three sizes, or now and then something else
        const back = triesSizes
          ? own.filter((_, n) => n !== 1)
          : chance(0.06)
            ? chance(0.5)
              ? own
              : own.slice(0, 1)
            : []
        const time = delivered + between(30, 200) * HOUR
        const returned =
          back.length > 0 &&
          step('returned', time, () => {
            for (const item of back) {
              item.returnedQuantity = item.quantity
              order.returnedTotal += item.price * item.quantity
            }
            order.status =
              back.length === own.length ? 'returned' : 'partially_returned'
            return {
              amount: order.returnedTotal,
              items: back.map(({ sku, quantity }) => ({ sku, quantity })),
            }
          })
        if (returned) refund(time + between(2, 48) * HOUR)
      }
    }

    items.push(...own)
    const time = (name: keyof typeof at) => {
      const value = at[name]
      return value === null ? null : iso(value)
    }
    return {
      id,
      customerId: customer.id,
      ...order,
      paymentMethod,
      paymentStatus: paymentStatusOf(order),
      email: customer.email,
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone,
      country: customer.country,
      city: customer.city,
      address: customer.address,
      shippingMethodId: method.id,
      shippingNames: Object.fromEntries(
        Object.entries(method.translations).map(([language, { name }]) => [
          language,
          name,
        ]),
      ),
      currency: seedSettings.currency,
      vatRate: seedSettings.vatRate,
      itemsTotal,
      shippingPrice,
      paymentFee,
      returnDays: seedSettings.returnDays,
      note: null,
      search:
        `${customer.firstName} ${customer.lastName} ${customer.email}`.toLowerCase(),
      version: 1,
      createdAt: iso(created),
      updatedAt: iso(updated),
      processedAt: time('processed'),
      packedAt: time('packed'),
      shippedAt: time('shipped'),
      deliveredAt: time('delivered'),
      cancelledAt: time('cancelled'),
      returnedAt: time('returned'),
      paidAt: time('paid'),
      refundedAt: time('refunded'),
    }
  })
  return { orders, items, events }
}

export const {
  orders: seedOrders,
  items: seedOrderItems,
  events: seedOrderEvents,
} = generateOrders()

// The rows as the tables name their columns, for the seed script and the
// tests: customerId is customer_id, and an object is JSON
type Value = string | number | null
export const toColumns = (row: object): Record<string, Value> =>
  Object.fromEntries(
    Object.entries(row).map(([key, value]: [string, unknown]) => [
      key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`),
      typeof value === 'object' && value !== null
        ? JSON.stringify(value)
        : (value as Value),
    ]),
  )
