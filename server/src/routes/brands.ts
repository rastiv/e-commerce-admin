import { Hono } from 'hono'
import * as z from 'zod'
import { asc, count, desc, eq, or, sql } from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { brands } from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { brandFields } from '../brands/fields'
import { isUniqueViolation } from '../lib/db-errors'
import { contains, pageQuery, sortQuery } from '../lib/list'
import { readId, readJson, readQuery } from '../lib/validation'
import { countProductsOfBrand } from '../products/count'
import type { Context } from 'hono'
import type { BrandRow } from '../db/schema'
import type { AppEnv } from '../types'

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const nameTaken = (c: Context) => c.json({ error: 'name_taken' }, 409)
// A brand with products cannot be deleted
const hasProducts = (c: Context, total: number) =>
  c.json({ error: 'has_products', count: total }, 409)

// The unique index is on the name with COLLATE NOCASE. SQLite still names
// the column in the error.
const isNameTaken = (error: unknown) => isUniqueViolation(error, 'brands.name')

// The fields the API sends, listed one by one, so a new column is not sent
// by accident
const toApiBrand = (brand: BrandRow) => ({
  id: brand.id,
  name: brand.name,
  url: brand.url,
  description: brand.description,
  createdAt: brand.createdAt,
  updatedAt: brand.updatedAt,
})

const sortColumns = {
  id: [brands.id],
  // In the same order as the unique index, so "adidas" and "Asics" sort
  // as a person expects
  name: [sql`${brands.name} COLLATE NOCASE`],
  url: [brands.url],
  createdAt: [brands.createdAt],
  updatedAt: [brands.updatedAt],
}

// q matches the name or the website
const listQuery = z.object({ ...pageQuery, sort: sortQuery(sortColumns) })

const createBody = z.object(brandFields)
const updateBody = z.object(brandFields).partial()

export const brandsRoutes = new Hono<AppEnv>()

brandsRoutes.get('/', requirePermission(PERMISSIONS.VIEW_BRANDS), async (c) => {
  const query = readQuery(c, listQuery)
  if (query.response) return query.response
  const { page, limit, sort, order, q } = query.data

  const where = q
    ? or(contains(brands.name, q), contains(brands.url, q))
    : undefined

  const direction = order === 'desc' ? desc : asc
  const db = getDb(c.env.DB)
  // One round trip for the page and the total
  const [rows, [totalRow]] = await db.batch([
    db
      .select()
      .from(brands)
      .where(where)
      // The id last, so rows with equal values keep a stable order across
      // pages
      .orderBy(...sortColumns[sort].map(direction), direction(brands.id))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ total: count() }).from(brands).where(where),
  ])

  return c.json({ data: rows.map(toApiBrand), total: totalRow.total })
})

brandsRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_BRANDS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)

    const brand = await getDb(c.env.DB)
      .select()
      .from(brands)
      .where(eq(brands.id, id))
      .get()
    return brand ? c.json({ brand: toApiBrand(brand) }) : notFound(c)
  },
)

brandsRoutes.post('/', requirePermission(PERMISSIONS.ADD_BRAND), async (c) => {
  const body = await readJson(c, createBody)
  if (body.response) return body.response

  try {
    const brand = await getDb(c.env.DB)
      .insert(brands)
      .values(body.data)
      .returning()
      .get()
    return c.json({ brand: toApiBrand(brand) }, 201)
  } catch (error) {
    if (isNameTaken(error)) return nameTaken(c)
    throw error
  }
})

brandsRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_BRAND),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    try {
      // .partial() leaves out a missing key, so only sent fields change
      const brand =
        Object.keys(body.data).length > 0
          ? await db
              .update(brands)
              .set(body.data)
              .where(eq(brands.id, id))
              .returning()
              .get()
          : await db.select().from(brands).where(eq(brands.id, id)).get()
      return brand ? c.json({ brand: toApiBrand(brand) }) : notFound(c)
    } catch (error) {
      if (isNameTaken(error)) return nameTaken(c)
      throw error
    }
  },
)

brandsRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_BRAND),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)

    const db = getDb(c.env.DB)
    const total = await countProductsOfBrand(db, id)
    if (total > 0) return hasProducts(c, total)

    const deleted = await db
      .delete(brands)
      .where(eq(brands.id, id))
      .returning({ id: brands.id })
      .get()
    return deleted ? c.body(null, 204) : notFound(c)
  },
)
