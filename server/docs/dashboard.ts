import * as z from 'zod'
import { salesQuery } from '../src/dashboard/fields'
import { cents, id, moment } from './schemas'
import type { RouteDocs } from './route'

const count = z.number().int()
const tag = 'Dashboard'

export const dashboardDocs: RouteDocs = {
  'GET /api/dashboard/sales': {
    tag,
    summary: 'Get the sales of a period',
    description:
      'What the customers keep: no cancelled or wholly returned orders, less what came back of the rest, and only in the shop’s currency. With the five best products, by pieces, and customers, by money.',
    query: salesQuery,
    status: 200,
    response: z.strictObject({
      columns: z
        .array(
          z.strictObject({ start: moment, sales: cents, orderCount: count }),
        )
        .describe('One from each moment to the next, also without orders'),
      products: z.array(
        z.strictObject({
          id,
          name: z.string(),
          imageUrl: z.string().nullable(),
          quantity: count.describe('The pieces that were kept'),
          sales: cents,
        }),
      ),
      customers: z.array(
        z.strictObject({
          id,
          firstName: z.string(),
          lastName: z.string(),
          orderCount: count,
          sales: cents,
        }),
      ),
    }),
  },
  'GET /api/dashboard/tasks': {
    tag,
    summary: 'Count what waits for someone',
    description: 'Now, whatever the period.',
    status: 200,
    response: z.strictObject({
      orders: z
        .strictObject({
          new: count,
          processing: count.describe('To pack'),
          packed: count.describe('To ship'),
          refundDue: count.describe('With money to give back'),
        })
        .describe('How many orders'),
      lowStock: count
        .nullable()
        .describe(
          'How many products are about to run out. `null` without `view_products`.',
        ),
    }),
  },
}
