import { Hono } from 'hono'
import * as z from 'zod'
import { and, asc, count, desc, eq, or } from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { GENDERS, customers, orders } from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { customerFields } from '../customers/fields'
import { isUniqueViolation } from '../lib/db-errors'
import { contains, fullName, pageQuery, sortQuery } from '../lib/list'
import { readId, readJson, readQuery } from '../lib/validation'
import type { Context } from 'hono'
import type { SQL } from 'drizzle-orm'
import type { CustomerRow } from '../db/schema'
import type { AppEnv } from '../types'

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const emailTaken = (c: Context) => c.json({ error: 'email_taken' }, 409)

// The fields the API sends, listed one by one, as for users, so a new
// column is not sent by accident
const toApiCustomer = (customer: CustomerRow) => ({
  id: customer.id,
  email: customer.email,
  firstName: customer.firstName,
  lastName: customer.lastName,
  country: customer.country,
  city: customer.city,
  address: customer.address,
  phone: customer.phone,
  gender: customer.gender,
  birthDate: customer.birthDate,
  isActive: customer.isActive,
  createdAt: customer.createdAt,
  updatedAt: customer.updatedAt,
})

const sortColumns = {
  id: [customers.id],
  name: [customers.lastName, customers.firstName],
  email: [customers.email],
  status: [customers.isActive],
  gender: [customers.gender],
  country: [customers.country],
  city: [customers.city],
  birthDate: [customers.birthDate],
  createdAt: [customers.createdAt],
  updatedAt: [customers.updatedAt],
}

// q matches the name, the email or the city
const listQuery = z.object({
  ...pageQuery,
  sort: sortQuery(sortColumns),
  gender: z.enum(GENDERS).optional(),
})

const createBody = z.object(customerFields)
const updateBody = z.object(customerFields).partial()

export const customersRoutes = new Hono<AppEnv>()

customersRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_CUSTOMERS),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    const { page, limit, sort, order, q, gender } = query.data

    const conditions: Array<SQL | undefined> = []
    if (q) {
      conditions.push(
        or(
          contains(fullName(customers.firstName, customers.lastName), q),
          contains(customers.email, q),
          contains(customers.city, q),
        ),
      )
    }
    if (gender) conditions.push(eq(customers.gender, gender))
    const where = and(...conditions)

    const direction = order === 'desc' ? desc : asc
    const db = getDb(c.env.DB)
    // One round trip for the page and the total
    const [rows, [totalRow]] = await db.batch([
      db
        .select()
        .from(customers)
        .where(where)
        // The id last, so rows with equal values keep a stable order across
        // pages
        .orderBy(...sortColumns[sort].map(direction), direction(customers.id))
        .limit(limit)
        .offset((page - 1) * limit),
      db.select({ total: count() }).from(customers).where(where),
    ])

    return c.json({ data: rows.map(toApiCustomer), total: totalRow.total })
  },
)

customersRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_CUSTOMERS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)

    const customer = await getDb(c.env.DB)
      .select()
      .from(customers)
      .where(eq(customers.id, id))
      .get()
    return customer
      ? c.json({ customer: toApiCustomer(customer) })
      : notFound(c)
  },
)

customersRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_CUSTOMER),
  async (c) => {
    const body = await readJson(c, createBody)
    if (body.response) return body.response

    try {
      const customer = await getDb(c.env.DB)
        .insert(customers)
        .values(body.data)
        .returning()
        .get()
      return c.json({ customer: toApiCustomer(customer) }, 201)
    } catch (error) {
      if (isUniqueViolation(error, 'customers.email')) return emailTaken(c)
      throw error
    }
  },
)

customersRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_CUSTOMER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    try {
      // .partial() leaves out a missing key, so only sent fields change
      const customer =
        Object.keys(body.data).length > 0
          ? await db
              .update(customers)
              .set(body.data)
              .where(eq(customers.id, id))
              .returning()
              .get()
          : await db.select().from(customers).where(eq(customers.id, id)).get()
      return customer
        ? c.json({ customer: toApiCustomer(customer) })
        : notFound(c)
    } catch (error) {
      if (isUniqueViolation(error, 'customers.email')) return emailTaken(c)
      throw error
    }
  },
)

customersRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_CUSTOMER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)

    const db = getDb(c.env.DB)
    // The sales stay in the reports: deactivate the customer instead
    const [{ total }] = await db
      .select({ total: count() })
      .from(orders)
      .where(eq(orders.customerId, id))
    if (total > 0) return c.json({ error: 'has_orders', count: total }, 409)

    const deleted = await db
      .delete(customers)
      .where(eq(customers.id, id))
      .returning({ id: customers.id })
      .get()
    return deleted ? c.body(null, 204) : notFound(c)
  },
)
