import { Hono } from 'hono'
import {
  and,
  asc,
  count,
  desc,
  eq,
  isNotNull,
  isNull,
  not,
  or,
  sql,
} from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { customerAddresses, customers, orders } from '../db/schema'
import { requirePermission } from '../auth/middleware'
import {
  createCustomerBody,
  customerListQuery,
  updateCustomerBody,
} from '../customers/fields'
import { customerStats } from '../customers/stats'
import { isUniqueViolation } from '../lib/db-errors'
import { contains, fullName } from '../lib/list'
import { toSearch } from '../lib/search'
import { readId, readJson, readQuery } from '../lib/validation'
import type { Context } from 'hono'
import type { BatchItem } from 'drizzle-orm/batch'
import type { SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { AddressInput } from '../customers/fields'
import type { AppEnv } from '../types'

type Db = ReturnType<typeof getDb>
type Statement = BatchItem<'sqlite'>

const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const emailTaken = (c: Context) => c.json({ error: 'email_taken' }, 409)
const invalidFields = (c: Context, fields: Array<string>) =>
  c.json({ error: 'invalid_request', fields }, 400)

const SORT_KEYS = {
  id: true,
  name: true,
  email: true,
  status: true,
  gender: true,
  country: true,
  city: true,
  birthDate: true,
  orderCount: true,
  spent: true,
  lastOrderAt: true,
  registeredAt: true,
  createdAt: true,
  updatedAt: true,
}
const listQuery = customerListQuery(SORT_KEYS)

// The fields the API sends, listed one by one, as for users, so a new
// column is not sent by accident. Each has a name of its own, because D1
// hands rows over by column name.
const customerColumns = ({
  stats,
  segment,
  country,
  city,
}: ReturnType<typeof customerStats>) => ({
  id: customers.id,
  email: customers.email,
  firstName: customers.firstName,
  lastName: customers.lastName,
  phone: customers.phone,
  gender: customers.gender,
  birthDate: customers.birthDate,
  isActive: customers.isActive,
  // null for a guest
  registeredAt: customers.registeredAt,
  marketingConsentAt: customers.marketingConsentAt,
  country: country.as('place_country'),
  city: city.as('place_city'),
  segment: segment.as('segment'),
  // Of the orders the customer kept, in cents of the shop's currency
  orderCount: sql<number>`coalesce(${stats.orderCount}, 0)`.as('orders_kept'),
  spent: sql<number>`coalesce(${stats.spent}, 0)`.as('total_spent'),
  averageOrder:
    sql<number>`CAST(round(coalesce(${stats.averageOrder}, 0)) AS INTEGER)`.as(
      'average',
    ),
  lastOrderAt: sql<string | null>`${stats.lastOrderAt}`.as('last_at'),
  createdAt: customers.createdAt,
  updatedAt: customers.updatedAt,
})

const customerDetails = async (db: Db, id: number) => {
  const from = customerStats(db)
  const [[customer], addresses] = await db.batch([
    db
      .select(customerColumns(from))
      .from(customers)
      .leftJoin(customerAddresses, from.onDefaultAddress)
      .leftJoin(from.stats, from.onStats)
      .where(eq(customers.id, id)),
    db
      .select({
        id: customerAddresses.id,
        firstName: customerAddresses.firstName,
        lastName: customerAddresses.lastName,
        phone: customerAddresses.phone,
        country: customerAddresses.country,
        city: customerAddresses.city,
        postalCode: customerAddresses.postalCode,
        address: customerAddresses.address,
        isDefault: customerAddresses.isDefault,
      })
      .from(customerAddresses)
      .where(eq(customerAddresses.customerId, id))
      .orderBy(asc(customerAddresses.id)),
  ])
  return (customer as typeof customer | undefined)
    ? { ...customer, addresses }
    : null
}

const insertAddresses = (
  db: Db,
  customerId: number | SQL,
  addresses: Array<AddressInput>,
): Array<Statement> =>
  addresses.length
    ? [
        // The columns in the order of the schema, as in routes/products.ts
        db
          .insert(customerAddresses)
          .select(
            sql`SELECT value ->> 'id', ${customerId}, value ->> 'firstName', value ->> 'lastName', value ->> 'phone', value ->> 'country', value ->> 'city', value ->> 'postalCode', value ->> 'address', value ->> 'isDefault' FROM json_each(${JSON.stringify(addresses)}) WHERE true`,
          ),
      ]
    : []

export const customersRoutes = new Hono<AppEnv>()

customersRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_CUSTOMERS),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    const { page, limit, sort, order, q, ...filters } = query.data

    const db = getDb(c.env.DB)
    const from = customerStats(db)
    const { stats, segment, country, city } = from
    // q matches the name, the email or the city
    const where = and(
      q
        ? or(
            contains(fullName(customers.firstName, customers.lastName), q),
            contains(customers.email, toSearch(q)),
            contains(city, q),
          )
        : undefined,
      filters.gender ? eq(customers.gender, filters.gender) : undefined,
      filters.type
        ? filters.type === 'guest'
          ? from.isGuest
          : not(from.isGuest)
        : undefined,
      filters.segment ? eq(segment, filters.segment) : undefined,
      filters.marketingConsent
        ? filters.marketingConsent === 'true'
          ? isNotNull(customers.marketingConsentAt)
          : isNull(customers.marketingConsentAt)
        : undefined,
    )

    const sortColumns: Record<
      keyof typeof SORT_KEYS,
      Array<SQL | SQLiteColumn>
    > = {
      id: [customers.id],
      name: [customers.lastName, customers.firstName],
      email: [customers.email],
      status: [customers.isActive],
      gender: [customers.gender],
      country: [country],
      city: [city],
      birthDate: [customers.birthDate],
      orderCount: [sql`coalesce(${stats.orderCount}, 0)`],
      spent: [sql`coalesce(${stats.spent}, 0)`],
      lastOrderAt: [sql`${stats.lastOrderAt}`],
      registeredAt: [customers.registeredAt],
      createdAt: [customers.createdAt],
      updatedAt: [customers.updatedAt],
    }
    const direction = order === 'desc' ? desc : asc
    const totals = db
      .select({ total: count() })
      .from(customers)
      .leftJoin(customerAddresses, from.onDefaultAddress)
      .where(where)
      .$dynamic()
    // The figures read every order, so only when the filter needs them
    if (filters.segment) totals.leftJoin(stats, from.onStats)

    // One round trip for the page and the total
    const [rows, [totalRow]] = await db.batch([
      db
        .select(customerColumns(from))
        .from(customers)
        .leftJoin(customerAddresses, from.onDefaultAddress)
        .leftJoin(stats, from.onStats)
        .where(where)
        // The id last, so rows with equal values keep a stable order across
        // pages
        .orderBy(
          ...sortColumns[sort].map((column) => direction(column)),
          direction(customers.id),
        )
        .limit(limit)
        .offset((page - 1) * limit),
      totals,
    ])

    return c.json({ data: rows, total: totalRow.total })
  },
)

customersRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_CUSTOMERS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const customer = await customerDetails(getDb(c.env.DB), id)
    return customer ? c.json({ customer }) : notFound(c)
  },
)

// Adds a registered customer. With the email of a guest, the guest becomes
// one and keeps the orders. A shop must confirm the email before it shows
// those orders to the customer.
customersRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_CUSTOMER),
  async (c) => {
    const body = await readJson(c, createCustomerBody)
    if (body.response) return body.response
    const { addresses, marketingConsent, ...values } = body.data
    // Only an address that is there has an id
    const known = addresses.flatMap(({ id }, index) =>
      id === undefined ? [] : [`addresses.${index}.id`],
    )
    if (known.length) return invalidFields(c, known)

    const db = getDb(c.env.DB)
    const existing = await db
      .select()
      .from(customers)
      .where(eq(customers.email, values.email))
      .get()
    // A guest who was deactivated stays so
    if (existing && (existing.registeredAt || !existing.isActive)) {
      return emailTaken(c)
    }

    const now = new Date().toISOString()
    const customer = {
      ...values,
      registeredAt: now,
      marketingConsentAt:
        existing?.marketingConsentAt ?? (marketingConsent ? now : null),
    }
    try {
      const results = await db.batch([
        existing
          ? db
              .update(customers)
              .set(customer)
              .where(
                and(
                  eq(customers.id, existing.id),
                  isNull(customers.registeredAt),
                ),
              )
              .returning({ id: customers.id })
          : db
              .insert(customers)
              .values(customer)
              .returning({ id: customers.id }),
        ...(insertAddresses(
          db,
          sql`(SELECT id FROM customers WHERE email = ${values.email})`,
          addresses,
        ) as unknown as []),
      ])
      const added = results[0].at(0)
      if (!added) return emailTaken(c)
      return c.json({ customer: await customerDetails(db, added.id) }, 201)
    } catch (error) {
      if (
        isUniqueViolation(error, 'customers.email') ||
        // Registered by someone else a moment ago, with a default address
        isUniqueViolation(error, 'customer_addresses.customer_id')
      ) {
        return emailTaken(c)
      }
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
    const body = await readJson(c, updateCustomerBody)
    if (body.response) return body.response
    const { addresses, marketingConsent, ...values } = body.data

    const db = getDb(c.env.DB)
    const current = await customerDetails(db, id)
    if (!current) return notFound(c)
    if (!Object.keys(body.data).length) return c.json({ customer: current })

    // A guest's address is only in the orders
    if (addresses?.length && !current.registeredAt) {
      return invalidFields(c, ['addresses'])
    }
    const own = new Set(current.addresses.map((address) => address.id))
    const unknown = (addresses ?? []).flatMap((address, index) =>
      address.id === undefined || own.has(address.id)
        ? []
        : [`addresses.${index}.id`],
    )
    if (unknown.length) return invalidFields(c, unknown)

    try {
      // .partial() leaves out a missing key, so only sent fields change
      await db.batch([
        db
          .update(customers)
          .set({
            ...values,
            ...(marketingConsent === false ? { marketingConsentAt: null } : {}),
            updatedAt: new Date().toISOString(),
          })
          .where(eq(customers.id, id)),
        // Nothing points to an address, so the list is written anew. The
        // ones that stay keep their ids.
        ...((addresses
          ? [
              db
                .delete(customerAddresses)
                .where(eq(customerAddresses.customerId, id)),
              ...insertAddresses(db, id, addresses),
            ]
          : []) as unknown as []),
      ])
    } catch (error) {
      if (isUniqueViolation(error, 'customers.email')) return emailTaken(c)
      throw error
    }
    const customer = await customerDetails(db, id)
    return customer ? c.json({ customer }) : notFound(c)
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
