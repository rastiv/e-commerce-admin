import { describe, expect, it } from 'vitest'
import { MAX_IMAGES } from 'shopdesk-shared/images'
import * as z from 'zod'
import { ROLE_IDS } from 'shopdesk-shared/roles'
import {
  DISCOUNT_CODE,
  DISCOUNT_STATUSES,
  discountOn,
  discountStatus,
  returnedTotalOf,
} from 'shopdesk-shared/discounts'
import {
  ORDER_STATUSES,
  orderBalance,
  paymentStatusOf,
} from 'shopdesk-shared/orders'
import { isLanguageCode } from 'shopdesk-shared/languages'
import { brandFields } from '../src/brands/fields'
import {
  createDiscountBody,
  wrongDiscountFields,
} from '../src/discounts/fields'
import { createCategoryBody } from '../src/categories/fields'
import { createCustomerBody } from '../src/customers/fields'
import { createProductBody } from '../src/products/fields'
import { settingsFields } from '../src/settings/fields'
import { createShippingMethodBody } from '../src/shipping/fields'
import { seedBrands } from '../seed/brands'
import { seedCategories } from '../seed/categories'
import { DEFAULT_LANGUAGE, seedLanguages } from '../seed/languages'
import {
  GUEST_COUNT,
  REGISTERED_COUNT,
  generateCustomers,
  seedCustomerAddresses,
  seedCustomers,
  seedHomes,
} from '../seed/customers'
import { SEED_TODAY } from '../seed/dates'
import {
  generateOrders,
  seedDiscounts,
  seedOrderEvents,
  seedOrderItems,
  seedOrders,
} from '../seed/orders'
import { generateProducts, seedProducts } from '../seed/products'
import { seedSettings } from '../seed/settings'
import { seedShippingMethods } from '../seed/shipping-methods'
import { seedUsers } from '../seed/users'

describe('seed users', () => {
  const demoAccounts = seedUsers.filter((user) => user.isDefault)

  it('have one active demo account per role', () => {
    expect(demoAccounts.map((user) => user.role).sort()).toEqual(
      [...ROLE_IDS].sort(),
    )
    for (const user of demoAccounts) expect(user.isActive).toBe(true)
  })

  it('have unique ids and unique lower-case example.com emails', () => {
    const emails = seedUsers.map((user) => user.email)
    expect(new Set(emails).size).toBe(emails.length)
    for (const email of emails) {
      expect(email).toMatch(/^[a-z0-9.]+@example\.com$/)
    }

    const ids = seedUsers.map((user) => user.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('have timestamps in toISOString() format, never updated before created', () => {
    for (const user of seedUsers) {
      expect(new Date(user.createdAt).toISOString()).toBe(user.createdAt)
      expect(new Date(user.updatedAt).toISOString()).toBe(user.updatedAt)
      expect(user.updatedAt >= user.createdAt).toBe(true)
    }
  })
})

describe('seed customers', () => {
  it('are the same on every run', () => {
    expect(generateCustomers()).toEqual({
      customers: seedCustomers,
      addresses: seedCustomerAddresses,
      homes: seedHomes,
    })
  })

  it('pass the API rules for customers', () => {
    for (const customer of seedCustomers) {
      const result = createCustomerBody.safeParse({
        ...customer,
        addresses: seedCustomerAddresses.filter(
          ({ customerId }) => customerId === customer.id,
        ),
      })
      expect(result.success, customer.email).toBe(true)
    }
  })

  it('are registered or guests, and a guest has an order but no address', () => {
    const guests = seedCustomers.filter((one) => one.registeredAt === null)
    expect(guests).toHaveLength(GUEST_COUNT)
    expect(seedCustomers).toHaveLength(GUEST_COUNT + REGISTERED_COUNT)
    const withAddress = new Set(
      seedCustomerAddresses.map(({ customerId }) => customerId),
    )
    const withOrder = new Set(seedOrders.map(({ customerId }) => customerId))
    for (const { id } of guests) {
      expect(withAddress.has(id)).toBe(false)
      expect(withOrder.has(id)).toBe(true)
    }
    // Some have several, and some of both agreed to get advertising
    expect(seedCustomerAddresses.length).toBeGreaterThan(withAddress.size)
    for (const isGuest of [true, false]) {
      const consents = seedCustomers.filter(
        (one) => (one.registeredAt === null) === isGuest,
      )
      expect(consents.some((one) => one.marketingConsentAt)).toBe(true)
      expect(consents.some((one) => !one.marketingConsentAt)).toBe(true)
    }
  })

  it('mostly order once or twice', () => {
    const counts = seedCustomers.map(
      ({ id }) => seedOrders.filter((order) => order.customerId === id).length,
    )
    const few = counts.filter((count) => count === 1 || count === 2)
    expect(few.length).toBeGreaterThan(seedCustomers.length / 2)
    expect(counts.some((count) => count > 10)).toBe(true)
  })

  it('have unique full names', () => {
    const names = seedCustomers.map(
      (customer) => `${customer.firstName} ${customer.lastName}`,
    )
    expect(new Set(names).size).toBe(names.length)
  })

  it('have ids from 1 and unique lower-case example.com emails', () => {
    expect(seedCustomers.map((customer) => customer.id)).toEqual(
      Array.from({ length: seedCustomers.length }, (_, index) => index + 1),
    )
    const emails = seedCustomers.map((customer) => customer.email)
    expect(new Set(emails).size).toBe(emails.length)
    for (const email of emails) {
      expect(email).toMatch(/^[a-z0-9.]+@example\.com$/)
    }
  })

  it('have timestamps in toISOString() format, never updated before created', () => {
    for (const customer of seedCustomers) {
      expect(new Date(customer.createdAt).toISOString()).toBe(
        customer.createdAt,
      )
      expect(customer.updatedAt >= customer.createdAt).toBe(true)
    }
  })

  it('have both genders, several countries and some inactive customers', () => {
    const genders = new Set(seedCustomers.map((customer) => customer.gender))
    expect(genders).toEqual(new Set(['male', 'female', null]))
    expect(
      new Set([...seedHomes.values()].map(({ country }) => country)).size,
    ).toBeGreaterThan(4)
    expect(seedCustomers.some((customer) => !customer.isActive)).toBe(true)
  })
})

describe('seed settings', () => {
  it('pass the rules of the API unchanged', () => {
    expect(seedSettings).toMatchObject(
      z.object(settingsFields).parse(seedSettings),
    )
    expect(seedSettings.email).toMatch(/@example\.com$/)
  })
})

describe('seed shipping methods', () => {
  it('pass the rules of the API unchanged, in every language', () => {
    for (const method of seedShippingMethods) {
      expect(method).toMatchObject(createShippingMethodBody.parse(method))
      expect(Object.keys(method.translations).sort()).toEqual(
        seedLanguages.map(({ code }) => code).sort(),
      )
    }
  })
})

describe('seed brands', () => {
  const schema = z.object(brandFields)

  it('pass the API rules for brands, with ids from 1', () => {
    seedBrands.forEach((brand, index) => {
      expect(brand.id).toBe(index + 1)
      expect(schema.safeParse(brand).success, brand.name).toBe(true)
    })
  })

  it('have names that differ also when case is ignored', () => {
    const names = seedBrands.map((brand) => brand.name.toLowerCase())
    expect(new Set(names).size).toBe(names.length)
  })

  it('link only to example.com', () => {
    for (const { url } of seedBrands) {
      if (url) expect(new URL(url).hostname).toMatch(/\.example\.com$/)
    }
  })

  it('have timestamps in toISOString() format, never updated before created', () => {
    for (const brand of seedBrands) {
      expect(new Date(brand.createdAt).toISOString()).toBe(brand.createdAt)
      expect(brand.updatedAt >= brand.createdAt).toBe(true)
    }
  })
})

describe('seed languages', () => {
  it('have one default language, which is active', () => {
    const defaults = seedLanguages.filter((language) => language.isDefault)
    expect(defaults.map((language) => language.code)).toEqual([
      DEFAULT_LANGUAGE,
    ])
    expect(defaults[0].isActive).toBe(true)
  })

  it('have codes from the shared list, as the API accepts only those', () => {
    for (const { code } of seedLanguages)
      expect(isLanguageCode(code), code).toBe(true)
  })

  it('have unique codes and positions', () => {
    for (const key of ['code', 'position'] as const) {
      const values = seedLanguages.map((language) => language[key])
      expect(new Set(values).size).toBe(values.length)
    }
  })
})

describe('seed categories', () => {
  const byId = new Map(
    seedCategories.map((category) => [category.id, category]),
  )
  const codes = new Set(seedLanguages.map((language) => language.code))

  it('pass the API rules for categories, with ids from 1', () => {
    seedCategories.forEach((category, index) => {
      expect(category.id).toBe(index + 1)
      const result = createCategoryBody.safeParse(category)
      expect(result.success, category.translations.en.name).toBe(true)
    })
  })

  it('have the default language, and only languages that exist', () => {
    for (const { translations } of seedCategories) {
      expect(translations[DEFAULT_LANGUAGE]).toBeDefined()
      for (const code of Object.keys(translations)) {
        expect(codes.has(code), code).toBe(true)
      }
    }
  })

  // The restore inserts them in this order, and a subcategory needs its
  // parent first
  it('form two levels, each parent a main category listed before it', () => {
    for (const { id, parentId } of seedCategories) {
      if (parentId === null) continue
      expect(parentId).toBeLessThan(id)
      expect(byId.get(parentId)?.parentId).toBeNull()
    }
    const main = seedCategories.filter((category) => category.parentId === null)
    expect(main.length).toBeGreaterThan(2)
    for (const { id } of main) {
      expect(seedCategories.some((category) => category.parentId === id)).toBe(
        true,
      )
    }
  })

  it('number each level in its order, from 0', () => {
    const levels = new Map<number | null, Array<number>>()
    for (const { parentId, position } of seedCategories) {
      levels.set(parentId, [...(levels.get(parentId) ?? []), position])
    }
    for (const [parentId, positions] of levels) {
      expect(positions, String(parentId)).toEqual(positions.map((_, i) => i))
    }
  })

  it('have names that differ under one parent in each language, whatever the case', () => {
    for (const code of codes) {
      const names = seedCategories
        .filter((category) => code in category.translations)
        .map(
          (category) =>
            `${category.parentId ?? 0}:${category.translations[code].name.toLowerCase()}`,
        )
      expect(new Set(names).size, code).toBe(names.length)
    }
  })

  it('show the fallback with one category left without Bulgarian', () => {
    expect(
      seedCategories.filter((category) => !('bg' in category.translations)),
    ).toHaveLength(1)
  })

  it('have timestamps in toISOString() format, never updated before created', () => {
    for (const category of seedCategories) {
      expect(new Date(category.createdAt).toISOString()).toBe(
        category.createdAt,
      )
      expect(category.updatedAt >= category.createdAt).toBe(true)
    }
  })
})

describe('seed products', () => {
  const parents = new Map(
    seedCategories.map((category) => [category.id, category.parentId]),
  )
  const brandIds = new Set(seedBrands.map((brand) => brand.id))
  const variants = seedProducts.flatMap((product) => product.variants)

  it('are the same on every run', () => {
    expect(generateProducts()).toEqual(seedProducts)
  })

  it('pass the API rules for products, with ids from 1', () => {
    seedProducts.forEach((product, index) => {
      expect(product.id).toBe(index + 1)
      const result = createProductBody.safeParse(product)
      expect(result.success, product.translations.en.name).toBe(true)
    })
  })

  it('have a main category, subcategories and a brand that exist', () => {
    for (const { categoryId, subcategoryIds, brandId } of seedProducts) {
      expect(parents.get(categoryId)).toBeNull()
      for (const id of subcategoryIds) {
        expect(parents.get(id)).toEqual(expect.any(Number))
      }
      expect(brandIds.has(brandId)).toBe(true)
    }
  })

  it('fill every category', () => {
    const used = new Set(
      seedProducts.flatMap((p) => [p.categoryId, ...p.subcategoryIds]),
    )
    for (const { id } of seedCategories)
      expect(used.has(id), String(id)).toBe(true)
  })

  it('have names that differ in each language', () => {
    for (const code of ['en', 'bg']) {
      const names = seedProducts.flatMap((product) =>
        code in product.translations ? [product.translations[code].name] : [],
      )
      expect(new Set(names).size, code).toBe(names.length)
    }
  })

  it('come in several colors, which are not in the name', () => {
    const colored = seedProducts.filter(
      (product) => new Set(product.variants.map((v) => v.color)).size > 1,
    )
    expect(colored.length).toBeGreaterThan(10)
    for (const { translations, variants: own } of seedProducts) {
      for (const { color } of own) {
        if (color) expect(translations.en.name).not.toContain(color)
      }
    }
  })

  it('have variants with ids from 1 and unique SKUs', () => {
    expect(variants.map((variant) => variant.id)).toEqual(
      variants.map((_, index) => index + 1),
    )
    expect(new Set(variants.map((variant) => variant.sku)).size).toBe(
      variants.length,
    )
  })

  it('have pictures in each color, drawn in client/public/demo', () => {
    const files = Object.keys(
      import.meta.glob('../../client/public/demo/*.svg', { query: '?raw' }),
    ).map((file) => file.replace('../../client/public/', ''))
    const keys = seedProducts.flatMap(({ images }) =>
      images.map(({ key }) => key),
    )
    expect([...new Set(keys)].sort()).toEqual(files.sort())
    for (const { images, variants: own } of seedProducts) {
      expect(images.length).toBeLessThanOrEqual(MAX_IMAGES)
      expect(new Set(images.map(({ key }) => key)).size).toBe(images.length)
      expect([...new Set(images.map(({ color }) => color))]).toEqual([
        ...new Set(own.map(({ color }) => color)),
      ])
    }
  })

  it('show inactive, sold out and untranslated products', () => {
    expect(seedProducts.some((product) => !product.isActive)).toBe(true)
    expect(
      seedProducts.some((product) =>
        product.variants.every((variant) => variant.stock === 0),
      ),
    ).toBe(true)
    expect(
      seedProducts.some((product) => !('bg' in product.translations)),
    ).toBe(true)
  })

  it('have timestamps in toISOString() format, never updated before created', () => {
    for (const product of seedProducts) {
      expect(new Date(product.createdAt).toISOString()).toBe(product.createdAt)
      expect(product.updatedAt >= product.createdAt).toBe(true)
    }
  })
})

describe('seed discounts', () => {
  it('pass the API rules, with one in every status', () => {
    for (const discount of seedDiscounts) {
      expect(discount.code).toMatch(DISCOUNT_CODE)
      expect(createDiscountBody.safeParse(discount).success).toBe(true)
      expect(wrongDiscountFields(discount)).toEqual([])
    }
    const now = new Date(SEED_TODAY).toISOString()
    expect(
      new Set(seedDiscounts.map((discount) => discountStatus(discount, now))),
    ).toEqual(new Set(DISCOUNT_STATUSES))
  })

  it('are used only by orders that they allow', () => {
    const used = seedOrders.filter(({ discountId }) => discountId !== null)
    expect(used.length).toBeGreaterThan(100)
    for (const order of used) {
      const discount = seedDiscounts[order.discountId! - 1]
      expect(order.discountCode).toBe(discount.code)
      expect(order.discountTotal).toBe(discountOn(order.itemsTotal, discount))
      expect(order.itemsTotal).toBeGreaterThanOrEqual(discount.minTotal ?? 0)
      expect(order.createdAt >= (discount.startsAt ?? '')).toBe(true)
      expect(order.createdAt < (discount.endsAt ?? '9')).toBe(true)
      if (discount.code === 'WELCOME10') {
        const kept = seedOrders.filter(
          (other) =>
            other.customerId === order.customerId &&
            other.createdAt < order.createdAt &&
            !(other.cancelledAt && other.cancelledAt <= order.createdAt) &&
            other.status !== 'returned',
        )
        expect(kept).toEqual([])
      }
    }
    for (const discount of seedDiscounts.filter((d) => d.oncePerCustomer)) {
      const customers = used
        .filter(
          (order) =>
            order.discountId === discount.id && order.status !== 'cancelled',
        )
        .map(({ customerId }) => customerId)
      expect(new Set(customers).size).toBe(customers.length)
    }
  })
})

describe('seed orders', () => {
  const itemsOf = new Map(
    seedOrders.map(({ id }) => [id, [] as typeof seedOrderItems]),
  )
  for (const item of seedOrderItems) itemsOf.get(item.orderId)?.push(item)

  it('are the same on every run', () => {
    expect(generateOrders()).toEqual({
      orders: seedOrders,
      items: seedOrderItems,
      events: seedOrderEvents,
    })
  })

  it('add up, with nothing left to refund after a day or two', () => {
    for (const order of seedOrders) {
      const items = itemsOf.get(order.id) ?? []
      expect(items.length).toBeGreaterThan(0)
      const total = (count: (item: (typeof items)[number]) => number) =>
        items.reduce((sum, item) => sum + item.price * count(item), 0)
      expect(total((item) => item.quantity)).toBe(order.itemsTotal)
      expect(returnedTotalOf(order, items)).toBe(order.returnedTotal)
      expect(order.total).toBe(
        order.itemsTotal +
          order.shippingPrice +
          order.paymentFee -
          order.discountTotal,
      )
      expect(order.paymentStatus).toBe(paymentStatusOf(order))
      const age = Date.parse(SEED_TODAY) - Date.parse(order.updatedAt)
      if (age > 3 * 24 * 60 * 60 * 1000) {
        expect(orderBalance(order), `order ${order.id}`).toBe(0)
      }
    }
  })

  it('hold only products and customers that were there already', () => {
    const products = new Map(
      seedProducts.flatMap((product) =>
        product.variants.map(({ id }) => [id, product] as const),
      ),
    )
    for (const order of seedOrders) {
      const customer = seedCustomers[order.customerId - 1]
      // A guest comes with the first order
      expect(customer.createdAt <= order.createdAt).toBe(true)
      for (const item of itemsOf.get(order.id) ?? []) {
        const product = products.get(item.variantId)
        expect(product && product.createdAt < order.createdAt).toBe(true)
      }
    }
  })

  it('come in every status, with their steps in order and before today', () => {
    expect(new Set(seedOrders.map(({ status }) => status))).toEqual(
      new Set(ORDER_STATUSES),
    )
    for (const order of seedOrders) {
      const steps = [
        order.createdAt,
        order.processedAt,
        order.packedAt,
        order.shippedAt,
        order.deliveredAt,
        order.returnedAt,
      ].filter((time) => time !== null)
      expect([...steps].sort()).toEqual(steps)
      expect(order.updatedAt < SEED_TODAY).toBe(true)
    }
  })

  it('have a history that ends where the order is', () => {
    const last = new Map(
      seedOrderEvents
        .filter(({ type }) => type !== 'paid' && type !== 'refunded')
        .map((event) => [event.orderId, event.type]),
    )
    for (const { id, status } of seedOrders) {
      expect(last.get(id)).toBe(
        status === 'new'
          ? 'created'
          : status === 'partially_returned'
            ? 'returned'
            : status,
      )
    }
  })

  it('show customers who kept one of three sizes', () => {
    const tried = seedOrders.filter((order) => {
      const items = itemsOf.get(order.id) ?? []
      return (
        order.status === 'partially_returned' &&
        items.length === 3 &&
        new Set(items.map(({ names }) => names.en)).size === 1
      )
    })
    expect(tried.length).toBeGreaterThan(5)
  })
})
