import { and, avg, count, eq, isNull, max, sql, sum } from 'drizzle-orm'
import { LAPSED_DAYS, VIP_SPENT } from 'shopdesk-shared/customers'
import { SETTINGS_ID, customerAddresses, customers, orders } from '../db/schema'
import type { CustomerSegment } from 'shopdesk-shared/customers'
import type { Db } from '../db'

const DAY = 24 * 60 * 60 * 1000

// What the customers bought and the segment that follows from it, worked out
// from the orders on each read, so nothing has to be kept in step.
export const customerStats = (db: Db) => {
  // What the customer keeps of an order, as amountDue() in
  // shopdesk-shared/orders. Only in the shop's currency: a sum over several
  // currencies means nothing.
  const kept = sql`CASE WHEN ${orders.currency} = (SELECT currency FROM settings WHERE id = ${SETTINGS_ID}) THEN ${orders.total} - ${orders.returnedTotal} END`
  const stats = db
    .select({
      customerId: orders.customerId,
      orderCount: count().as('order_count'),
      spent: sum(kept).mapWith(Number).as('spent'),
      averageOrder: avg(kept).mapWith(Number).as('average_order'),
      lastOrderAt: max(orders.createdAt).as('last_order_at'),
    })
    .from(orders)
    .where(sql`${orders.status} NOT IN ('cancelled', 'returned')`)
    .groupBy(orders.customerId)
    .as('stats')

  const lapsedBefore = new Date(Date.now() - LAPSED_DAYS * DAY).toISOString()
  // The rules are described in shopdesk-shared/customers
  const segment = sql<CustomerSegment>`CASE WHEN ${stats.orderCount} IS NULL THEN 'no_orders' WHEN ${stats.lastOrderAt} < ${lapsedBefore} THEN 'lapsed' WHEN ${stats.spent} >= ${VIP_SPENT} THEN 'vip' WHEN ${stats.orderCount} > 1 THEN 'regular' ELSE 'new' END`

  // From the default address, or for a guest from the last order
  const place = (column: 'country' | 'city' | 'citySearch') =>
    sql<
      string | null
    >`coalesce(${customerAddresses[column]}, (SELECT ${sql.identifier(orders[column].name)} FROM orders AS latest WHERE latest.customer_id = ${customers.id} ORDER BY latest.id DESC LIMIT 1))`

  return {
    stats,
    segment,
    country: place('country'),
    city: place('city'),
    citySearch: place('citySearch'),
    onStats: eq(stats.customerId, customers.id),
    onDefaultAddress: and(
      eq(customerAddresses.customerId, customers.id),
      eq(customerAddresses.isDefault, true),
    ),
    isGuest: isNull(customers.registeredAt),
  }
}
