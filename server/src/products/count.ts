import { sql } from 'drizzle-orm'
import type { getDb } from '../db'

type Db = ReturnType<typeof getDb>

// How many products are in a category, as their main category or as one of
// their subcategories. A category is one or the other, so none counts twice.
export const countProductsInCategory = async (db: Db, id: number) => {
  const row = await db.get<{ total: number }>(
    sql`SELECT (SELECT count(*) FROM products WHERE category_id = ${id}) + (SELECT count(*) FROM product_subcategories WHERE category_id = ${id}) AS total`,
  )
  return row.total
}

export const countProductsOfBrand = async (db: Db, id: number) => {
  const row = await db.get<{ total: number }>(
    sql`SELECT count(*) AS total FROM products WHERE brand_id = ${id}`,
  )
  return row.total
}
