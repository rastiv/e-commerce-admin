import { and, count, eq, isNotNull, isNull, not, or, sql } from 'drizzle-orm'
import { customerAddresses, customers } from '../db/schema'
import { contains, pageOf } from '../lib/list'
import { toSearch } from '../lib/search'
import { customerListQuery } from './fields'
import { customerColumns } from './read'
import { customerStats } from './stats'
import type * as z from 'zod'
import type { SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { Db } from '../db'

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
export const listQuery = customerListQuery(SORT_KEYS)

// A page of the customers, and how many match
export const listCustomers = async (
  db: Db,
  query: z.output<typeof listQuery>,
) => {
  const { sort, q, ...filters } = query
  const from = customerStats(db)
  const { stats, segment, country, city, citySearch } = from
  // q matches the name, the email or the city
  const where = and(
    q
      ? or(
          contains(customers.search, toSearch(q)),
          contains(citySearch, toSearch(q)),
        )
      : undefined,
    filters.gender ? eq(customers.gender, filters.gender) : undefined,
    filters.type
      ? filters.type === 'guest'
        ? from.isGuest
        : not(from.isGuest)
      : undefined,
    filters.segment ? eq(segment, filters.segment) : undefined,
    filters.marketingConsent === undefined
      ? undefined
      : filters.marketingConsent
        ? isNotNull(customers.marketingConsentAt)
        : isNull(customers.marketingConsentAt),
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
  const { limit, offset, direction } = pageOf(query)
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
      .offset(offset),
    totals,
  ])

  return { data: rows, total: totalRow.total }
}
