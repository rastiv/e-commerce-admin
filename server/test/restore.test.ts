import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test'
import worker from '../src/index'
import { toSearch } from '../src/lib/search'
import { RESTORED_TABLES } from '../src/restore/statements'
import { restoreDemoData } from '../src/restore/restore'
import { seedBrands } from '../seed/brands'
import { seedCategories } from '../seed/categories'
import { seedCustomers } from '../seed/customers'
import { seedLanguages } from '../seed/languages'
import { seedUsers } from '../seed/users'
import {
  countSessions,
  createBrand,
  createCategory,
  createLanguages,
  createUser,
  login,
} from './helpers'

const columnsOf = async (table: string) =>
  (
    await env.DB.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>()
  ).results.map((column) => column.name)

const countOf = async (table: string) =>
  (
    await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{
      n: number
    }>()
  )?.n

const seedCategoryTranslations = seedCategories.flatMap((category) =>
  Object.entries(category.translations).map(
    ([language, translation]) => [category.id, language, translation] as const,
  ),
)

// Loads the real demo data into the seed_ copies, as `pnpm run db:seed`
// does. The password hash only has to be text here.
const loadSeedCopies = async () => {
  const insert = (table: string, row: Record<string, unknown>) => {
    const columns = Object.keys(row)
    return env.DB.prepare(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    ).bind(
      ...Object.values(row).map((v) =>
        typeof v === 'boolean' ? Number(v) : v,
      ),
    )
  }
  await env.DB.batch([
    ...seedUsers.map((user) =>
      insert('seed_users', {
        id: user.id,
        email: user.email,
        password_hash: 'pbkdf2_sha256$100000$c2FsdA==$aGFzaA==',
        first_name: user.firstName,
        last_name: user.lastName,
        address: user.address,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        is_active: user.isActive,
        is_default: user.isDefault,
        created_at: user.createdAt,
        updated_at: user.updatedAt,
      }),
    ),
    ...seedCustomers.map((customer) =>
      insert('seed_customers', {
        id: customer.id,
        email: customer.email,
        first_name: customer.firstName,
        last_name: customer.lastName,
        country: customer.country,
        city: customer.city,
        address: customer.address,
        phone: customer.phone,
        gender: customer.gender,
        birth_date: customer.birthDate,
        is_active: customer.isActive,
        created_at: customer.createdAt,
        updated_at: customer.updatedAt,
      }),
    ),
    ...seedBrands.map((brand) =>
      insert('seed_brands', {
        id: brand.id,
        name: brand.name,
        url: brand.url,
        description: brand.description,
        created_at: brand.createdAt,
        updated_at: brand.updatedAt,
      }),
    ),
    ...seedLanguages.map((language) =>
      insert('seed_languages', {
        code: language.code,
        name: language.name,
        is_default: language.isDefault,
        is_active: language.isActive,
        position: language.position,
        created_at: language.createdAt,
        updated_at: language.updatedAt,
      }),
    ),
    ...seedCategories.map((category) =>
      insert('seed_categories', {
        id: category.id,
        parent_id: category.parentId,
        position: category.position,
        created_at: category.createdAt,
        updated_at: category.updatedAt,
      }),
    ),
    ...seedCategoryTranslations.map(([categoryId, language, translation]) =>
      insert('seed_category_translations', {
        category_id: categoryId,
        language,
        name: translation.name,
        description: translation.description,
        search: toSearch(translation.name),
      }),
    ),
  ])
}

describe('the seed_ copies', () => {
  it.each(RESTORED_TABLES)(
    'have the same columns as %s, in the same order',
    async (table) => {
      expect(await columnsOf(`seed_${table}`)).toEqual(await columnsOf(table))
    },
  )
})

describe('restoreDemoData', () => {
  it('puts the demo data back and removes what visitors changed', async () => {
    await loadSeedCopies()
    // A visitor's changes: a new user who is signed in, a new brand, and a
    // new subcategory under a new main category
    await createUser({ email: 'visitor@example.com' })
    await login('visitor@example.com')
    await createBrand({ name: 'Visitor brand' })
    await createLanguages()
    const main = await createCategory({
      translations: { en: { name: 'Visitor category' } },
    })
    await createCategory({
      parentId: main.id,
      translations: {
        en: { name: 'Visitor subcategory' },
        bg: { name: 'Подкатегория' },
      },
    })

    const result = await restoreDemoData(env.DB)

    expect(result.restored).toBe(true)
    for (const table of RESTORED_TABLES) {
      const differences = await env.DB.prepare(
        `SELECT COUNT(*) AS n FROM (SELECT * FROM ${table} EXCEPT SELECT * FROM seed_${table})`,
      ).first<{ n: number }>()
      expect(differences?.n, table).toBe(0)
      expect(await countOf(table)).toBe(await countOf(`seed_${table}`))
    }
    expect(await countSessions()).toBe(0)
  })

  it('lets new rows continue after the demo data, not after the deleted ones', async () => {
    await loadSeedCopies()
    // Ids that a visitor's rows took before the restore
    for (let n = 0; n < 3; n++) await createBrand({ name: `Extra ${n}` })

    await restoreDemoData(env.DB)
    const brand = await createBrand({ name: 'After the restore' })
    expect(brand.id).toBe(seedBrands.length + 1)
  })

  it('writes well under half of the daily limit of 100,000 rows', async () => {
    await loadSeedCopies()
    const result = await restoreDemoData(env.DB)
    if (!result.restored) throw new Error('Not restored')

    const rows =
      seedUsers.length +
      seedCustomers.length +
      seedBrands.length +
      seedLanguages.length +
      seedCategories.length +
      seedCategoryTranslations.length
    // Each row is deleted and inserted again, with its index entries
    expect(result.rowsWritten).toBeGreaterThanOrEqual(rows)
    expect(result.rowsWritten).toBeLessThan(50_000)
  })

  it('changes nothing when a copy is empty, as before the first seed', async () => {
    await createUser({ email: 'visitor@example.com' })
    await login('visitor@example.com')

    const result = await restoreDemoData(env.DB)

    expect(result).toEqual({
      restored: false,
      emptyCopies: [
        'seed_users',
        'seed_customers',
        'seed_brands',
        'seed_languages',
        'seed_categories',
        'seed_category_translations',
      ],
    })
    expect(await countOf('users')).toBe(1)
    expect(await countSessions()).toBe(1)
  })
})

describe('the cron trigger', () => {
  it('runs the restore through the Worker', async () => {
    await loadSeedCopies()
    await createBrand({ name: 'Visitor brand' })

    const controller = createScheduledController({ cron: '5 0 * * *' })
    const context = createExecutionContext()
    await worker.scheduled(controller, env, context)
    await waitOnExecutionContext(context)

    expect(await countOf('brands')).toBe(seedBrands.length)
  })
})
