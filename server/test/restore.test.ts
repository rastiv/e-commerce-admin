import { describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test'
import worker from '../src/index'
import { personSearch, toSearch } from '../src/lib/search'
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
import { seedSettings } from '../seed/settings'
import { seedShippingMethods } from '../seed/shipping-methods'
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

const seedProductTranslations = seedProducts.flatMap((product) =>
  Object.entries(product.translations).map(
    ([language, translation]) => [product.id, language, translation] as const,
  ),
)
const seedProductSubcategories = seedProducts.flatMap((product) =>
  product.subcategoryIds.map((categoryId) => [product.id, categoryId] as const),
)
const seedProductVariants = seedProducts.flatMap((product) =>
  product.variants.map((variant, position) => ({
    ...variant,
    product_id: product.id,
    position,
  })),
)

const seedProductImages = seedProducts.flatMap((product) =>
  product.images.map(({ key, color }, position) => ({
    product_id: product.id,
    key,
    color,
    position,
  })),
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
  // Thousands of rows, so each table in one statement
  const insertAll = (table: string, rows: Array<object>) => {
    const all = rows.map(toColumns)
    const columns = Object.keys(all[0])
    return env.DB.prepare(
      `INSERT INTO ${table} (${columns.join(', ')}) SELECT ${columns.map((name) => `value ->> '${name}'`).join(', ')} FROM json_each(?)`,
    ).bind(JSON.stringify(all))
  }
  await env.DB.batch([
    insertAll('seed_customers', seedCustomers),
    insertAll('seed_customer_addresses', seedCustomerAddresses),
    insertAll('seed_discounts', seedDiscounts),
    insertAll('seed_orders', seedOrders),
    insertAll('seed_order_items', seedOrderItems),
    insertAll('seed_order_events', seedOrderEvents),
    insert('seed_settings', {
      id: 1,
      shop_name: seedSettings.shopName,
      email: seedSettings.email,
      phone: seedSettings.phone,
      address: seedSettings.address,
      currency: seedSettings.currency,
      created_at: seedSettings.createdAt,
      updated_at: seedSettings.updatedAt,
      vat_rate: seedSettings.vatRate,
      vat_number: seedSettings.vatNumber,
      cash_on_delivery_active: seedSettings.cashOnDeliveryActive,
      cash_on_delivery_fee: seedSettings.cashOnDeliveryFee,
      bank_transfer_active: seedSettings.bankTransferActive,
      bank_holder: seedSettings.bankHolder,
      iban: seedSettings.iban,
      card_active: seedSettings.cardActive,
      return_days: seedSettings.returnDays,
    }),
    ...seedShippingMethods.flatMap(
      ({
        id,
        price,
        freeFrom,
        isActive,
        position,
        translations,
        ...method
      }) => [
        insert('seed_shipping_methods', {
          id,
          price,
          free_from: freeFrom,
          is_active: isActive,
          position,
          created_at: method.createdAt,
          updated_at: method.updatedAt,
        }),
        ...Object.entries(translations).map(([language, translation]) =>
          insert('seed_shipping_method_translations', {
            method_id: id,
            language,
            ...translation,
          }),
        ),
      ],
    ),
    ...seedUsers.map((user) =>
      insert('seed_users', {
        id: user.id,
        email: user.email,
        password_hash: 'pbkdf2_sha256$100000$c2FsdA==$aGFzaA==',
        first_name: user.firstName,
        last_name: user.lastName,
        search: personSearch(user),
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
    ...seedProducts.map((product) =>
      insert('seed_products', {
        id: product.id,
        category_id: product.categoryId,
        brand_id: product.brandId,
        audience: product.audience,
        price: product.price,
        is_active: product.isActive,
        created_at: product.createdAt,
        updated_at: product.updatedAt,
      }),
    ),
    ...seedProductTranslations.map(([productId, language, translation]) =>
      insert('seed_product_translations', {
        product_id: productId,
        language,
        name: translation.name,
        description: translation.description,
        search: toSearch(translation.name),
      }),
    ),
    ...seedProductSubcategories.map(([productId, categoryId]) =>
      insert('seed_product_subcategories', {
        product_id: productId,
        category_id: categoryId,
      }),
    ),
    ...seedProductVariants.map((variant) =>
      insert('seed_product_variants', variant),
    ),
    ...seedProductImages.map((image) => insert('seed_product_images', image)),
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
