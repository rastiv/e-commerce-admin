import { asc, eq, sql } from 'drizzle-orm'
import { customerAddresses, customers } from '../db/schema'
import { customerStats } from './stats'
import type { Db } from '../db'

// The fields the API sends, listed one by one, as for users, so a new
// column is not sent by accident. Each has a name of its own, because D1
// hands rows over by column name.
export const customerColumns = ({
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

// One customer with the addresses, or null
export const customerDetails = async (db: Db, id: number) => {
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
