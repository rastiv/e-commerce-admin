import { orderBalance, paymentStatusOf } from 'shopdesk-shared/orders'
import { seedCustomers, seedHomes } from './customers.ts'
import { SEED_TODAY } from './dates.ts'
import { seedProducts } from './products.ts'
import { createRandom } from './random.ts'
import { seedSettings } from './settings.ts'
import { seedShippingMethods } from './shipping-methods.ts'
import { seedUsers } from './users.ts'
import type { SeedCustomer } from './customers.ts'
import type {
  OrderEvent,
  OrderStatus,
  PaymentMethod,
} from 'shopdesk-shared/orders'

export const ORDER_COUNT = 1000

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const END = Date.parse(SEED_TODAY)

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

// Who orders and when. As in a real shop, most customers order once or
// twice, and a small part of them brings most of the orders.
const planVisits = (count: number, random: () => number) => {
  const visits: Array<{ customer: SeedCustomer; time: number }> = []
  const loyal: Array<{ customer: SeedCustomer; left: number }> = []
  const cameAt = (customer: SeedCustomer) => Date.parse(customer.createdAt)
  // Any time after the customer came, up to the last minutes of the data
  const later = (customer: SeedCustomer, end = END - HOUR / 4) =>
    cameAt(customer) + (end - cameAt(customer)) * random()

  for (const customer of seedCustomers.filter(({ isActive }) => isActive)) {
    // The first order makes the guest
    if (customer.registeredAt === null) {
      visits.push({ customer, time: cameAt(customer) })
      if (random() < 0.12) visits.push({ customer, time: later(customer) })
      continue
    }
    const kind = random()
    // Has only an account so far
    if (kind < 0.1) continue
    // The others order soon after they register
    const soon = Math.min(cameAt(customer) + random() * 2 * DAY, END - HOUR / 4)
    visits.push({ customer, time: soon })
    if (kind < 0.35) continue
    if (kind < 0.67) {
      // One, two or a few more, and some of them then stop
      const stopsAt = Math.min(cameAt(customer) + 90 * DAY, END - HOUR / 4)
      const end = random() < 0.4 ? stopsAt : undefined
      const more = 1 + Math.floor(random() ** 1.5 * 6)
      for (let n = 0; n < more; n++) {
        visits.push({ customer, time: later(customer, end) })
      }
      continue
    }
    // No one orders much more often than every ten days
    const left = Math.floor((END - cameAt(customer)) / (10 * DAY))
    loyal.push({ customer, left })
  }
  // The loyal ones make the rest
  while (visits.length < count) {
    const open = loyal.filter(({ left }) => left > 0)
    if (!open.length) throw new Error('Too few loyal customers')
    const one = open[Math.floor(random() * open.length)]
    one.left--
    visits.push({ customer: one.customer, time: later(one.customer) })
  }
  return visits.sort((a, b) => a.time - b.time)
}

export const generateOrders = (count = ORDER_COUNT, seed = 20261230) => {
  const random = createRandom(seed)
  const chance = (probability: number) => random() < probability
  const between = (min: number, max: number) => min + random() * (max - min)
  const pick = <T>(items: ReadonlyArray<T>): T =>
    items[Math.floor(random() * items.length)]

  const visits = planVisits(count, random)

  // Who works on the orders
  const staff = seedUsers.filter(
    (user) =>
      user.isActive && (user.role === 'employee' || user.role === 'manager'),
  )
  const events: Array<SeedOrderEvent> = []

  let itemId = 0
  const items: Array<SeedOrderItem> = []

  const orders = visits.map(({ customer, time: created }, index) => {
    const id = index + 1
    const home = seedHomes.get(customer.id)!
    // Only what the shop had by then. Some products sell more than others.
    const favorite = <T>(list: Array<T>): T =>
      list[Math.floor(random() ** 1.7 * list.length)]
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

    // To an address, to an office of the courier, or picked up in the shop
    const place = pick([0, 0, 0, 1, 1, 1, 2])
    const method = seedShippingMethods[place]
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
      country: home.country,
      city: home.city,
      address: place === 0 ? home.address : null,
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
      postalCode: place === 0 ? home.postalCode : null,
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
