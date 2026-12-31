import { beforeEach, describe, expect, it } from 'vitest'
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
    for (const role of [
      'administrator',
      'manager',
      'moderator',
      'accountant',
    ]) {
      await insertUser(`${role}@example.com`, role)
    }
    const { results } = await env.DB.prepare(
      'SELECT role FROM users ORDER BY id',
    ).all<{ role: string }>()
    expect(results.map(({ role }) => role)).toEqual([
      'administrator',
      'manager',
      'moderator',
      'accountant',
    ])
  })

  it('rejects an unknown role', async () => {
    await expect(insertUser('root@example.com', 'superuser')).rejects.toThrow(
      /CHECK constraint failed/,
    )
  })

  it('rejects a second account with the same email', async () => {
    await insertUser('ada@example.com', 'accountant')
    await expect(insertUser('ada@example.com', 'accountant')).rejects.toThrow(
      /UNIQUE constraint failed/,
    )
  })

  it('fills in the defaults, with timestamps in toISOString() format', async () => {
    await insertUser('ada@example.com', 'accountant')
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
      `INSERT INTO customers (email, first_name, last_name, gender)
       VALUES ('grace@example.com', 'Grace', 'Hopper', ?)`,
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

describe('languages table', () => {
  const insertLanguage = (code: string, isDefault: boolean) =>
    env.DB.prepare(
      'INSERT INTO languages (code, name, is_default) VALUES (?, ?, ?)',
    )
      .bind(code, code, Number(isDefault))
      .run()

  it('rejects a second default language', async () => {
    await insertLanguage('en', true)
    await insertLanguage('bg', false)
    await expect(insertLanguage('de', true)).rejects.toThrow(
      /UNIQUE constraint failed/,
    )
  })
})

describe('categories tables', () => {
  const run = (query: string, ...values: Array<unknown>) =>
    env.DB.prepare(query)
      .bind(...values)
      .run()
  const insertCategory = (parentId: number | null = null) =>
    run('INSERT INTO categories (parent_id) VALUES (?)', parentId)
  const insertTranslation = (categoryId: number, language: string) =>
    run(
      'INSERT INTO category_translations (category_id, language, name, search) VALUES (?, ?, ?, ?)',
      categoryId,
      language,
      'Shoes',
      'shoes',
    )

  beforeEach(async () => {
    await run(
      "INSERT INTO languages (code, name, is_default) VALUES ('en', 'English', 1)",
    )
  })

  it('reject a parent or a language that does not exist', async () => {
    await expect(insertCategory(99)).rejects.toThrow(
      /FOREIGN KEY constraint failed/,
    )
    await insertCategory()
    await expect(insertTranslation(1, 'xx')).rejects.toThrow(
      /FOREIGN KEY constraint failed/,
    )
  })

  it('keep one translation per category and language', async () => {
    await insertCategory()
    await insertTranslation(1, 'en')
    await expect(insertTranslation(1, 'en')).rejects.toThrow(
      /UNIQUE constraint failed/,
    )
  })

  it('delete the translations with their category', async () => {
    await insertCategory()
    await insertTranslation(1, 'en')
    await run('DELETE FROM categories WHERE id = 1')
    const left = await env.DB.prepare(
      'SELECT count(*) AS n FROM category_translations',
    ).first<{ n: number }>()
    expect(left?.n).toBe(0)
  })

  it('keep a language that has translations', async () => {
    await insertCategory()
    await insertTranslation(1, 'en')
    await expect(
      run("DELETE FROM languages WHERE code = 'en'"),
    ).rejects.toThrow(/FOREIGN KEY constraint failed/)
  })
})

describe('product_variants table', () => {
  it('rejects the same color and size twice, also when one is missing', async () => {
    await env.DB.batch(
      [
        "INSERT INTO languages (code, name, is_default) VALUES ('en', 'English', 1)",
        'INSERT INTO categories (id) VALUES (1)',
        "INSERT INTO brands (id, name) VALUES (1, 'Trailforge')",
        "INSERT INTO products (id, category_id, brand_id, audience, price) VALUES (1, 1, 1, 'men', 100)",
      ].map((query) => env.DB.prepare(query)),
    )
    let sku = 0
    const insertVariant = (color: string | null, size: string | null) =>
      env.DB.prepare(
        'INSERT INTO product_variants (product_id, color, size, sku) VALUES (1, ?, ?, ?)',
      )
        .bind(color, size, `SKU-${++sku}`)
        .run()

    for (const [color, size] of [
      ['red', '42'],
      [null, '42'],
      ['red', null],
      [null, null],
    ] as const) {
      await insertVariant(color, size)
      await expect(insertVariant(color, size)).rejects.toThrow(
        /UNIQUE constraint failed/,
      )
    }
    await insertVariant('blue', '42')
  })
})
