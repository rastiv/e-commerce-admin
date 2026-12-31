import { and, eq, ne, sql } from 'drizzle-orm'
import { discountRefusal } from 'shopdesk-shared/discounts'
import { customerStats } from '../customers/stats'
import { customers, discounts, orders } from '../db/schema'
import { isCheckViolation, isNotNullViolation } from '../lib/db-errors'
import type { DiscountRefusal } from 'shopdesk-shared/discounts'
import type { SQL } from 'drizzle-orm'
import type { getDb } from '../db'
import type { DiscountRow } from '../db/schema'

type Db = ReturnType<typeof getDb>

// The discount behind a code, or why this order cannot use it. A guest is
// known by the email, so ordering without an account gives no second first
// order.
export const findDiscountFor = async (
  db: Db,
  code: string,
  { customerId, itemsTotal }: { customerId?: number; itemsTotal: number },
): Promise<
  | { discount: DiscountRow; refusal?: never }
  | { discount?: never; refusal: DiscountRefusal }
> => {
  const { stats, segment, onStats } = customerStats(db)
  const [discount, customer] = await Promise.all([
    db.select().from(discounts).where(eq(discounts.code, code)).get(),
    customerId === undefined
      ? undefined
      : db
          .select({
            segment,
            hasUsedIt:
              sql<number>`EXISTS (SELECT 1 FROM orders AS used JOIN discounts AS own ON own.id = used.discount_id WHERE own.code = ${code} AND used.customer_id = ${customers.id} AND used.status <> 'cancelled')`.mapWith(
                Boolean,
              ),
          })
          .from(customers)
          .leftJoin(stats, onStats)
          .where(eq(customers.id, customerId))
          .get(),
  ])
  if (!discount) return { refusal: 'unknown' }
  const refusal = discountRefusal(discount, {
    itemsTotal,
    segment: customer?.segment ?? 'no_orders',
    hasUsedIt: customer?.hasUsedIt ?? false,
  })
  return refusal ? { refusal } : { discount }
}

// Counts one more use, right after its order is added in the same batch.
// Two orders may both pass findDiscountFor(), so the database has the last
// word, and a refusal undoes the whole batch: a check refuses more uses than
// allowed, and the NULL, which the column does not take, a second one of the
// same customer.
export const addUse = (db: Db, discountId: number) =>
  db
    .update(discounts)
    .set({
      usedCount: sql`CASE WHEN ${discounts.oncePerCustomer} AND (${db
        .select({ uses: sql`count(*)` })
        .from(orders)
        .where(
          and(
            eq(orders.discountId, discountId),
            ne(orders.status, 'cancelled'),
            sql`${orders.customerId} = (SELECT added.customer_id FROM orders AS added ORDER BY added.id DESC LIMIT 1)`,
          ),
        )}) > 1 THEN NULL ELSE ${discounts.usedCount} + 1 END`,
      // An order does not edit the discount
      updatedAt: sql`${discounts.updatedAt}`,
    })
    .where(eq(discounts.id, discountId))

// A cancelled order gives its use back
export const removeUse = (db: Db, discountId: number, guard: SQL) =>
  db
    .update(discounts)
    .set({
      usedCount: sql`${discounts.usedCount} - 1`,
      updatedAt: sql`${discounts.updatedAt}`,
    })
    .where(and(eq(discounts.id, discountId), guard))

export const refusalOf = (error: unknown): DiscountRefusal | null => {
  if (isCheckViolation(error, 'discounts_uses_check')) return 'used_up'
  if (isNotNullViolation(error, 'discounts.used_count')) return 'already_used'
  return null
}
