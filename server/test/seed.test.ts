import { describe, expect, it } from 'vitest'
import { ROLE_IDS } from 'e-commerce-shared/roles'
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
