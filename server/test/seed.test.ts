import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { ROLE_IDS } from 'e-commerce-shared/roles'
import { customerFields } from '../src/customers/fields'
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
