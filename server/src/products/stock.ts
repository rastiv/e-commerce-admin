import { sql } from 'drizzle-orm'
import { LOW_STOCK } from 'shopdesk-shared/stock'

// The pieces in stock, over all colors and sizes. products.id by name, as
// Drizzle leaves the table out of a query on one table.
export const stock = sql<number>`(SELECT coalesce(sum(variant.stock), 0) FROM product_variants AS variant WHERE variant.product_id = products.id)`

export const isLowStock = sql`${stock} <= ${LOW_STOCK}`
