import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test'
import worker from '../src/index'
import {
  MOVED_TABLES,
  ORDERS_TODAY,
  RESTORED_TABLES,
} from '../src/restore/statements'
import { restoreDemoData } from '../src/restore/restore'
import { seedBrands } from '../seed/brands'
import { seedCategories } from '../seed/categories'
import { seedCustomerAddresses, seedCustomers } from '../seed/customers'
import { SEED_TODAY } from '../seed/dates'
import { seedLanguages } from '../seed/languages'
import {
  seedDiscounts,
  seedOrderEvents,
  seedOrderItems,
  seedOrders,
  toColumns,
} from '../seed/orders'
import { seedProducts } from '../seed/products'
import { seedUsers } from '../seed/users'
import {
  countSessions,
  createBrand,
  createCategory,
  createLanguages,
  createProduct,
  createUser,
  login,
} from './helpers'
import {
  loadSeedCopies,
  seedCategoryTranslations,
  seedProductImages,
  seedProductSubcategories,
  seedProductTranslations,
  seedProductVariants,
} from './demo-data'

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

describe('the seed_ copies', () => {
  it('have the same columns as their tables, in the same order', async () => {
    for (const table of RESTORED_TABLES) {
      expect
        .soft(await columnsOf(`seed_${table}`), table)
        .toEqual(await columnsOf(table))
    }
  })
})

describe('restoreDemoData', () => {
  it('puts the demo data back and removes what visitors changed', async () => {
    await loadSeedCopies()
    // A visitor's changes: a new user who is signed in, a new brand, a new
    // subcategory under a new main category, and a product in both
    await createUser({ email: 'visitor@example.com' })
    await login('visitor@example.com')
    const visitorBrand = await createBrand({ name: 'Visitor brand' })
    await createLanguages()
    const main = await createCategory({
      translations: { en: { name: 'Visitor category' } },
    })
    const sub = await createCategory({
      parentId: main.id,
      translations: {
        en: { name: 'Visitor subcategory' },
        bg: { name: 'Подкатегория' },
      },
    })
    await createProduct({
      categoryId: main.id,
      subcategoryIds: [sub.id],
      brandId: visitorBrand.id,
    })

    const result = await restoreDemoData(env.DB)

    expect(result.restored).toBe(true)
    for (const table of RESTORED_TABLES) {
      expect(await countOf(table)).toBe(await countOf(`seed_${table}`))
      // Their dates move, which the next test checks
      if (table in MOVED_TABLES) continue
      const differences = await env.DB.prepare(
        `SELECT COUNT(*) AS n FROM (SELECT * FROM ${table} EXCEPT SELECT * FROM seed_${table})`,
      ).first<{ n: number }>()
      expect(differences?.n, table).toBe(0)
    }
    expect(await countSessions()).toBe(0)
  })

  it('moves the dates of the customers and orders up to yesterday', async () => {
    expect(ORDERS_TODAY).toBe(SEED_TODAY)
    for (const [table, columns] of Object.entries(MOVED_TABLES)) {
      expect(await columnsOf(table)).toEqual(columns)
    }
    await loadSeedCopies()
    await restoreDemoData(env.DB)

    const today = new Date().toISOString().slice(0, 10)
    const moved = Date.parse(today) - Date.parse(SEED_TODAY)
    const move = (value: string | number | null) =>
      typeof value === 'string'
        ? new Date(Date.parse(value) + moved).toISOString()
        : null
    for (const [table, rows] of [
      ['customers', seedCustomers],
      ['discounts', seedDiscounts],
      ['orders', seedOrders],
      ['order_events', seedOrderEvents],
    ] as const) {
      const { results } = await env.DB.prepare(
        `SELECT * FROM ${table} ORDER BY id`,
      ).all()
      expect(results).toEqual(
        rows.map((row) =>
          Object.fromEntries(
            Object.entries(toColumns(row)).map(([name, value]) => [
              name,
              name.endsWith('_at')
                ? move(value)
                : typeof value === 'boolean'
                  ? Number(value)
                  : value,
            ]),
          ),
        ),
      )
    }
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
      seedCustomerAddresses.length +
      seedBrands.length +
      seedLanguages.length +
      seedCategories.length +
      seedCategoryTranslations.length +
      seedProducts.length +
      seedProductTranslations.length +
      seedProductSubcategories.length +
      seedProductVariants.length +
      seedProductImages.length +
      seedDiscounts.length +
      seedOrders.length +
      seedOrderItems.length +
      seedOrderEvents.length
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
        'seed_settings',
        'seed_users',
        'seed_customers',
        'seed_customer_addresses',
        'seed_brands',
        'seed_languages',
        'seed_categories',
        'seed_category_translations',
        'seed_products',
        'seed_product_translations',
        'seed_product_subcategories',
        'seed_product_variants',
        'seed_product_images',
        'seed_shipping_methods',
        'seed_shipping_method_translations',
        'seed_discounts',
        'seed_orders',
        'seed_order_items',
        'seed_order_events',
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
    await env.UPLOADS.put('uploads/visitor.webp', 'image')
    await env.DB.prepare("INSERT INTO uploads (key) VALUES ('x')").run()

    const controller = createScheduledController({ cron: '5 0 * * *' })
    const context = createExecutionContext()
    await worker.scheduled(controller, env, context)
    await waitOnExecutionContext(context)

    expect(await countOf('brands')).toBe(seedBrands.length)
    // The visitors' images are gone, and the daily limit starts again
    expect((await env.UPLOADS.list()).objects).toEqual([])
    expect(await countOf('uploads')).toBe(0)
  })

  it('keeps the uploads when there is no demo data to restore', async () => {
    await env.UPLOADS.put('uploads/visitor.webp', 'image')
    const context = createExecutionContext()
    await worker.scheduled(createScheduledController(), env, context)
    await waitOnExecutionContext(context)
    expect((await env.UPLOADS.list()).objects).toHaveLength(1)
  })
})
