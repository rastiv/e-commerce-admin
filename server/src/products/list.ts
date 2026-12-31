import * as z from 'zod'
import { and, count, eq, gte, lte, or, sql } from 'drizzle-orm'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { COLOR_IDS } from 'shopdesk-shared/colors'
import { LOW_STOCK } from 'shopdesk-shared/stock'
import { brands, products } from '../db/schema'
import { langQuery } from '../lib/fields'
import { contains, pageOf, pageQuery, queryFlag, sortQuery } from '../lib/list'
import { toSearch } from '../lib/search'
import { defaultLanguage } from '../lib/translations'
import {
  asked,
  fallback,
  namesIn,
  search,
  selectProducts,
  toApiProduct,
} from './read'
import { isLowStock, stock } from './stock'
import type { Db } from '../db'

const sortColumns = {
  id: products.id,
  // The name in lower case, so Cyrillic names sort as a person expects
  name: search,
  brand: sql`${brands.name} COLLATE NOCASE`,
  price: products.price,
  stock,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
}

const queryId = z.coerce.number().int().positive().optional()
const queryAmount = z.coerce.number().int().min(0).optional()

export const listQuery = z.object({
  ...pageQuery,
  // The names are shown, searched and sorted in it
  ...langQuery.shape,
  sort: sortQuery(sortColumns),
  categoryId: queryId.describe('A main category or a subcategory'),
  brandId: queryId,
  audience: z.enum(AUDIENCE_IDS).optional(),
  active: queryFlag,
  inStock: queryFlag.describe('Whether any color and size is in stock'),
  lowStock: queryFlag.describe(
    `Whether ${LOW_STOCK} pieces or fewer are left, over all the variants`,
  ),
  color: z.enum(COLOR_IDS).optional().describe('One that the product comes in'),
  minPrice: queryAmount.describe('In cents, included'),
  maxPrice: queryAmount.describe('In cents, included'),
})
type ListQuery = z.output<typeof listQuery>

const matches = ({ q, ...filters }: ListQuery) =>
  and(
    filters.categoryId === undefined
      ? undefined
      : or(
          eq(products.categoryId, filters.categoryId),
          sql`EXISTS (SELECT 1 FROM product_subcategories AS link WHERE link.product_id = ${products.id} AND link.category_id = ${filters.categoryId})`,
        ),
    filters.brandId === undefined
      ? undefined
      : eq(products.brandId, filters.brandId),
    filters.audience === undefined
      ? undefined
      : eq(products.audience, filters.audience),
    filters.active === undefined
      ? undefined
      : eq(products.isActive, filters.active),
    filters.inStock === undefined
      ? undefined
      : filters.inStock
        ? sql`${stock} > 0`
        : sql`${stock} = 0`,
    filters.lowStock === undefined
      ? undefined
      : filters.lowStock
        ? isLowStock
        : sql`NOT ${isLowStock}`,
    filters.color === undefined
      ? undefined
      : sql`EXISTS (SELECT 1 FROM product_variants AS variant WHERE variant.product_id = ${products.id} AND variant.color = ${filters.color})`,
    filters.minPrice === undefined
      ? undefined
      : gte(products.price, filters.minPrice),
    filters.maxPrice === undefined
      ? undefined
      : lte(products.price, filters.maxPrice),
    // The name, or the SKU of any variant
    q
      ? or(
          contains(search, toSearch(q)),
          sql`EXISTS (SELECT 1 FROM product_variants AS variant WHERE variant.product_id = ${products.id} AND ${contains(sql`variant.sku`, q)})`,
        )
      : undefined,
  )

// A page of the products, and how many match
export const listProducts = async (db: Db, query: ListQuery) => {
  const { sort, lang } = query
  const where = matches(query)
  const { limit, offset, direction } = pageOf(query)
  const joins = namesIn(lang ?? defaultLanguage)
  // One round trip for the page and the total
  const [rows, [totalRow]] = await db.batch([
    selectProducts(db, lang)
      .where(where)
      // The id last, so rows with equal values keep a stable order across
      // pages
      .orderBy(direction(sortColumns[sort]), direction(products.id))
      .limit(limit)
      .offset(offset),
    // The names, for a search
    db
      .select({ total: count() })
      .from(products)
      .leftJoin(asked, joins.asked)
      .leftJoin(fallback, joins.fallback)
      .where(where),
  ])

  return { data: rows.map(toApiProduct), total: totalRow.total }
}
