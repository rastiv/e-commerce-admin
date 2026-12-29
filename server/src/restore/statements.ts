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
] as const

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
  ...RESTORED_TABLES.map(
    (table) => `INSERT INTO ${table} SELECT * FROM seed_${table}`,
  ),
]
