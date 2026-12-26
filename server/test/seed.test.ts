import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { ROLE_IDS } from 'e-commerce-shared/roles'
import { brandFields } from '../src/brands/fields'
import { customerFields } from '../src/customers/fields'
import { seedBrands } from '../seed/brands'
import {
  CUSTOMER_COUNT,
  generateCustomers,
  seedCustomers,
} from '../seed/customers'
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
