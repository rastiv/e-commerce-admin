import { sql } from 'drizzle-orm'
import { orders } from '../db/schema'

// orderBalance() below 0 from shopdesk-shared/orders in SQL: the shop still
// owes the customer money
export const refundDue = sql`(${orders.paidTotal} - ${orders.refundedTotal} > CASE WHEN ${orders.status} IN ('cancelled', 'returned') THEN 0 ELSE ${orders.total} - ${orders.returnedTotal} END)`
