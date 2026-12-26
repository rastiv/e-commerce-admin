import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'

// Plain SQL on purpose: the database must enforce these rules even for a
// query that does not go through the typed Drizzle schema
const insertUser = (email: string, role: string) =>
  env.DB.prepare(
    `INSERT INTO users (email, password_hash, first_name, last_name, role)
     VALUES (?, 'hash', 'Ada', 'Lovelace', ?)`,
  )
    .bind(email, role)
    .run()

describe('users table', () => {
  it('accepts each of the four roles', async () => {
    for (const role of ['administrator', 'manager', 'employee', 'guest']) {
      await insertUser(`${role}@example.com`, role)
    }
    const { results } = await env.DB.prepare(
      'SELECT role FROM users ORDER BY id',
    ).all<{ role: string }>()
    expect(results.map(({ role }) => role)).toEqual([
      'administrator',
      'manager',
      'employee',
      'guest',
    ])
  })

  it('rejects an unknown role', async () => {
    await expect(insertUser('root@example.com', 'superuser')).rejects.toThrow(
      /CHECK constraint failed/,
    )
  })

  it('rejects a second account with the same email', async () => {
    await insertUser('ada@example.com', 'guest')
    await expect(insertUser('ada@example.com', 'guest')).rejects.toThrow(
      /UNIQUE constraint failed/,
    )
  })

  it('fills in the defaults, with timestamps in toISOString() format', async () => {
    await insertUser('ada@example.com', 'guest')
    const user = await env.DB.prepare(
      'SELECT is_active, is_default, created_at, updated_at FROM users',
    ).first<Record<string, unknown>>()

    expect(user).toMatchObject({ is_active: 1, is_default: 0 })
    const isoTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
    expect(user?.created_at).toMatch(isoTimestamp)
    expect(user?.updated_at).toMatch(isoTimestamp)
  })
})

describe('customers table', () => {
  const insertCustomer = (gender: string | null) =>
    env.DB.prepare(
      `INSERT INTO customers (email, first_name, last_name, country, city, gender)
       VALUES ('grace@example.com', 'Grace', 'Hopper', 'US', 'New York', ?)`,
    )
      .bind(gender)
      .run()

  it('accepts no gender or one of the two', async () => {
    await insertCustomer(null)
    await env.DB.prepare('DELETE FROM customers').run()
    await insertCustomer('female')
  })

  it('rejects an unknown gender', async () => {
    await expect(insertCustomer('other')).rejects.toThrow(
      /CHECK constraint failed/,
    )
  })
})

describe('brands table', () => {
  const insertBrand = (name: string) =>
    env.DB.prepare('INSERT INTO brands (name) VALUES (?)').bind(name).run()

  it('rejects a second brand with the same name in another case', async () => {
    await insertBrand('Trailforge')
    await expect(insertBrand('TRAILFORGE')).rejects.toThrow(
      /UNIQUE constraint failed/,
    )
  })
})
