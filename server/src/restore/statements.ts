// The SQL that puts the demo data back. The nightly cron runs it in one D1
// batch (src/restore/restore.ts), and `pnpm run db:seed` runs it right after
// it fills the seed_ copies, so both give the same result.
//
// This file has no imports, so the seed script, which runs in Node, can
// import it.

// The tables the restore replaces, each with a seed_ copy of its demo data
// (migrations/0004_create_seed_copies.sql and later ones), in an order where
// a table comes before the tables that point to it. Subcategories point to
// main categories in the same table, which SQLite checks at the end of each
// statement.
export const RESTORED_TABLES = [
  'settings',
  'users',
  'customers',
  'customer_addresses',
  'brands',
  'languages',
  'categories',
  'category_translations',
  'products',
  'product_translations',
  'product_subcategories',
  'product_variants',
  'product_images',
  'shipping_methods',
  'shipping_method_translations',
  'discounts',
  'orders',
  'order_items',
  'order_events',
] as const

// The day that the demo orders were made up to, the same as SEED_TODAY in
// seed/dates.ts, which a test checks
export const ORDERS_TODAY = '2026-12-30'

// Every column of the tables whose dates move, in the order of the table,
// which a test checks
const ORDER_COLUMNS = [
  'id',
  'customer_id',
  'status',
  'payment_method',
  'payment_status',
  'email',
  'first_name',
  'last_name',
  'phone',
  'country',
  'city',
  'address',
  'shipping_method_id',
  'shipping_names',
  'currency',
  'vat_rate',
  'items_total',
  'shipping_price',
  'payment_fee',
  'total',
  'returned_total',
  'paid_total',
  'refunded_total',
  'return_days',
  'note',
  'search',
  'version',
  'created_at',
  'updated_at',
  'processed_at',
  'packed_at',
  'shipped_at',
  'delivered_at',
  'cancelled_at',
  'returned_at',
  'paid_at',
  'refunded_at',
  'postal_code',
  'discount_id',
  'discount_code',
  'discount_type',
  'discount_value',
  'discount_total',
  'city_search',
]
export const MOVED_TABLES: Record<string, Array<string>> = {
  customers: [
    'id',
    'email',
    'first_name',
    'last_name',
    'phone',
    'gender',
    'birth_date',
    'is_active',
    'created_at',
    'updated_at',
    'registered_at',
    'marketing_consent_at',
    'search',
  ],
  // Their start and end too, so the same ones are always active
  discounts: [
    'id',
    'code',
    'description',
    'type',
    'value',
    'min_total',
    'segments',
    'starts_at',
    'ends_at',
    'max_uses',
    'once_per_customer',
    'is_active',
    'used_count',
    'created_at',
    'updated_at',
  ],
  orders: ORDER_COLUMNS,
  order_events: [
    'id',
    'order_id',
    'type',
    'user_id',
    'user_name',
    'details',
    'created_at',
  ],
}

// The dates of the orders and of the customers who made them move by the days
// since ORDERS_TODAY, so the last ones are always from yesterday and the
// charts never go stale. They move while they are copied, as an UPDATE
// afterwards would write each row twice.
const DAYS_SINCE = `CAST(julianday('now', 'start of day') - julianday('${ORDERS_TODAY}') AS INTEGER) || ' days'`
const copyTable = (table: string) => {
  const columns = table in MOVED_TABLES ? MOVED_TABLES[table] : null
  const values = columns
    ? columns
        .map((column) =>
          column.endsWith('_at')
            ? `strftime('%Y-%m-%dT%H:%M:%fZ', ${column}, ${DAYS_SINCE})`
            : column,
        )
        .join(', ')
    : '*'
  return `INSERT INTO ${table} SELECT ${values} FROM seed_${table}`
}

export const restoreStatements = () => [
  // Every visitor is signed out: the role buttons sign them in again
  'DELETE FROM sessions',
  // The files go right after this, in restore.ts
  'DELETE FROM uploads',
  // Tables that point to others go first
  ...[...RESTORED_TABLES].reverse().map((table) => `DELETE FROM ${table}`),
  // The ids start again where the demo data's end
  `DELETE FROM sqlite_sequence WHERE name IN (${RESTORED_TABLES.map((table) => `'${table}'`).join(', ')})`,
  // The copies have the same columns in the same order
  ...RESTORED_TABLES.map(copyTable),
]
