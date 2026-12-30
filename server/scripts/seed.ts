// Writes the demo data as SQL to .wrangler/seed.sql. `pnpm run db:seed` then
// applies it to the local D1 database. The SQL fills the seed_ copies, which
// the nightly restore copies back, and then runs that restore, so the real
// tables get the demo data too, replacing what is there.
//
// Runs in Node, which strips the TypeScript types, so imports name their
// .ts files.
import { pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { seedBrands } from '../seed/brands.ts'
import { seedCategories } from '../seed/categories.ts'
import { seedCustomers } from '../seed/customers.ts'
import { seedLanguages } from '../seed/languages.ts'
import {
  seedOrderEvents,
  seedOrderItems,
  seedOrders,
  toColumns,
} from '../seed/orders.ts'
import { seedProducts } from '../seed/products.ts'
import { seedSettings } from '../seed/settings.ts'
import { seedShippingMethods } from '../seed/shipping-methods.ts'
import { seedUsers } from '../seed/users.ts'
import { toSearch } from '../src/lib/search.ts'
import {
  RESTORED_TABLES,
  restoreStatements,
} from '../src/restore/statements.ts'

// The same format as hashPassword() in src/auth/password.ts, which uses Web
// Crypto in the Worker. PBKDF2 gives the same bytes in both, and
// test/password.test.ts checks a hash made here.
const hashPasswordInNode = (password: string) => {
  const salt = randomBytes(16)
  const hash = pbkdf2Sync(password, salt, 100_000, 32, 'sha256')
  return [
    'pbkdf2_sha256',
    100_000,
    salt.toString('base64'),
    hash.toString('base64'),
  ].join('$')
}

type Value = string | number | boolean | null

const sqlValue = (value: Value) => {
  if (value === null) return 'NULL'
  if (typeof value === 'boolean') return value ? '1' : '0'
  if (typeof value === 'number') return String(value)
  return `'${value.replaceAll("'", "''")}'`
}

// INSERT statements of at most 50 rows each, to stay well within D1's limit
// on the length of one statement
const insert = (
  table: string,
  columns: Array<string>,
  rows: Array<Array<Value>>,
) => {
  const statements = []
  for (let start = 0; start < rows.length; start += 50) {
    const values = rows
      .slice(start, start + 50)
      .map((row) => `  (${row.map(sqlValue).join(', ')})`)
    statements.push(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES\n${values.join(',\n')};`,
    )
  }
  return statements.join('\n\n')
}

const users = insert(
  'seed_users',
  [
    'id',
    'email',
    'password_hash',
    'first_name',
    'last_name',
    'address',
    'phone',
    'role',
    'avatar',
    'is_active',
    'is_default',
    'created_at',
    'updated_at',
  ],
  seedUsers.map((user) => [
    user.id,
    user.email,
    hashPasswordInNode(user.password),
    user.firstName,
    user.lastName,
    user.address,
    user.phone,
    user.role,
    user.avatar,
    user.isActive,
    user.isDefault,
    user.createdAt,
    user.updatedAt,
  ]),
)

const customers = insert(
  'seed_customers',
  [
    'id',
    'email',
    'first_name',
    'last_name',
    'country',
    'city',
    'address',
    'phone',
    'gender',
    'birth_date',
    'is_active',
    'created_at',
    'updated_at',
  ],
  seedCustomers.map((customer) => [
    customer.id,
    customer.email,
    customer.firstName,
    customer.lastName,
    customer.country,
    customer.city,
    customer.address,
    customer.phone,
    customer.gender,
    customer.birthDate,
    customer.isActive,
    customer.createdAt,
    customer.updatedAt,
  ]),
)

const brands = insert(
  'seed_brands',
  ['id', 'name', 'url', 'description', 'created_at', 'updated_at'],
  seedBrands.map((brand) => [
    brand.id,
    brand.name,
    brand.url,
    brand.description,
    brand.createdAt,
    brand.updatedAt,
  ]),
)

const languages = insert(
  'seed_languages',
  [
    'code',
    'name',
    'is_default',
    'is_active',
    'position',
    'created_at',
    'updated_at',
  ],
  seedLanguages.map((language) => [
    language.code,
    language.name,
    language.isDefault,
    language.isActive,
    language.position,
    language.createdAt,
    language.updatedAt,
  ]),
)

const categories = insert(
  'seed_categories',
  ['id', 'parent_id', 'created_at', 'updated_at', 'position'],
  seedCategories.map((category) => [
    category.id,
    category.parentId,
    category.createdAt,
    category.updatedAt,
    category.position,
  ]),
)

const categoryTranslations = insert(
  'seed_category_translations',
  ['category_id', 'language', 'name', 'description', 'search'],
  seedCategories.flatMap((category) =>
    Object.entries(category.translations).map(([language, translation]) => [
      category.id,
      language,
      translation.name,
      translation.description,
      toSearch(translation.name),
    ]),
  ),
)

const products = insert(
  'seed_products',
  [
    'id',
    'category_id',
    'brand_id',
    'audience',
    'price',
    'is_active',
    'created_at',
    'updated_at',
  ],
  seedProducts.map((product) => [
    product.id,
    product.categoryId,
    product.brandId,
    product.audience,
    product.price,
    product.isActive,
    product.createdAt,
    product.updatedAt,
  ]),
)

const productTranslations = insert(
  'seed_product_translations',
  ['product_id', 'language', 'name', 'description', 'search'],
  seedProducts.flatMap((product) =>
    Object.entries(product.translations).map(([language, translation]) => [
      product.id,
      language,
      translation.name,
      translation.description,
      toSearch(translation.name),
    ]),
  ),
)

const productSubcategories = insert(
  'seed_product_subcategories',
  ['product_id', 'category_id'],
  seedProducts.flatMap((product) =>
    product.subcategoryIds.map((categoryId) => [product.id, categoryId]),
  ),
)

const productVariants = insert(
  'seed_product_variants',
  ['id', 'product_id', 'color', 'size', 'sku', 'stock', 'position'],
  seedProducts.flatMap((product) =>
    product.variants.map((variant, position) => [
      variant.id,
      product.id,
      variant.color,
      variant.size,
      variant.sku,
      variant.stock,
      position,
    ]),
  ),
)

const productImages = insert(
  'seed_product_images',
  ['product_id', 'key', 'color', 'position'],
  seedProducts.flatMap((product) =>
    product.images.map(({ key, color }, position) => [
      product.id,
      key,
      color,
      position,
    ]),
  ),
)

const settings = insert(
  'seed_settings',
  [
    'id',
    'shop_name',
    'email',
    'phone',
    'address',
    'currency',
    'created_at',
    'updated_at',
    'vat_rate',
    'vat_number',
    'cash_on_delivery_active',
    'cash_on_delivery_fee',
    'bank_transfer_active',
    'bank_holder',
    'iban',
    'card_active',
    'return_days',
  ],
  [
    [
      1,
      seedSettings.shopName,
      seedSettings.email,
      seedSettings.phone,
      seedSettings.address,
      seedSettings.currency,
      seedSettings.createdAt,
      seedSettings.updatedAt,
      seedSettings.vatRate,
      seedSettings.vatNumber,
      seedSettings.cashOnDeliveryActive,
      seedSettings.cashOnDeliveryFee,
      seedSettings.bankTransferActive,
      seedSettings.bankHolder,
      seedSettings.iban,
      seedSettings.cardActive,
      seedSettings.returnDays,
    ],
  ],
)

const shippingMethods = insert(
  'seed_shipping_methods',
  [
    'id',
    'price',
    'free_from',
    'is_active',
    'position',
    'created_at',
    'updated_at',
  ],
  seedShippingMethods.map((method) => [
    method.id,
    method.price,
    method.freeFrom,
    method.isActive,
    method.position,
    method.createdAt,
    method.updatedAt,
  ]),
)

const shippingMethodTranslations = insert(
  'seed_shipping_method_translations',
  ['method_id', 'language', 'name', 'description'],
  seedShippingMethods.flatMap((method) =>
    Object.entries(method.translations).map(([language, translation]) => [
      method.id,
      language,
      translation.name,
      translation.description,
    ]),
  ),
)

const insertRows = (table: string, rows: Array<object>) => {
  const columns = rows.map(toColumns)
  return insert(
    table,
    Object.keys(columns[0]),
    columns.map((row) => Object.values(row)),
  )
}
const orders = insertRows('seed_orders', seedOrders)
const orderItems = insertRows('seed_order_items', seedOrderItems)
const orderEvents = insertRows('seed_order_events', seedOrderEvents)

// The demo data keeps its ids, so the demo accounts keep theirs
const clearCopies = RESTORED_TABLES.map(
  (table) => `DELETE FROM seed_${table};`,
).join('\n')
const restore = restoreStatements()
  .map((statement) => `${statement};`)
  .join('\n')

const sql = `-- Generated by scripts/seed.ts. Do not edit.
${clearCopies}

${settings}

${shippingMethods}

${shippingMethodTranslations}

${users}

${customers}

${brands}

${languages}

${categories}

${categoryTranslations}

${products}

${productTranslations}

${productSubcategories}

${productVariants}

${productImages}

${orders}

${orderItems}

${orderEvents}

-- The same restore as the nightly cron (src/restore/statements.ts)
${restore}
`

const output = path.join(import.meta.dirname, '..', '.wrangler', 'seed.sql')
mkdirSync(path.dirname(output), { recursive: true })
writeFileSync(output, sql)
console.log(
  `Wrote ${seedUsers.length} users, ${seedCustomers.length} customers, ${seedBrands.length} brands, ${seedLanguages.length} languages, ${seedCategories.length} categories, ${seedProducts.length} products and ${seedOrders.length} orders to ${output}`,
)
