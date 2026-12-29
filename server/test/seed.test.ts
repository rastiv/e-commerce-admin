import { describe, expect, it } from 'vitest'
import { MAX_IMAGES } from 'shopdesk-shared/images'
import * as z from 'zod'
import { ROLE_IDS } from 'shopdesk-shared/roles'
import { isLanguageCode } from 'shopdesk-shared/languages'
import { brandFields } from '../src/brands/fields'
import { createCategoryBody } from '../src/categories/fields'
import { customerFields } from '../src/customers/fields'
import { createProductBody } from '../src/products/fields'
import { settingsFields } from '../src/settings/fields'
import { createShippingMethodBody } from '../src/shipping/fields'
import { seedBrands } from '../seed/brands'
import { seedCategories } from '../seed/categories'
import { DEFAULT_LANGUAGE, seedLanguages } from '../seed/languages'
import {
  CUSTOMER_COUNT,
  generateCustomers,
  seedCustomers,
} from '../seed/customers'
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
    expect(generateCustomers()).toEqual(seedCustomers)
  })

  it('pass the API rules for customers', () => {
    expect(seedCustomers).toHaveLength(CUSTOMER_COUNT)
    const schema = z.object(customerFields)
    for (const customer of seedCustomers) {
      const result = schema.safeParse(customer)
      expect(result.success, customer.email).toBe(true)
    }
  })

  it('have unique full names', () => {
    const names = seedCustomers.map(
      (customer) => `${customer.firstName} ${customer.lastName}`,
    )
    expect(new Set(names).size).toBe(names.length)
  })

  it('have ids from 1 and unique lower-case example.com emails', () => {
    expect(seedCustomers.map((customer) => customer.id)).toEqual(
      Array.from({ length: CUSTOMER_COUNT }, (_, index) => index + 1),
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
      new Set(seedCustomers.map((customer) => customer.country)).size,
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
