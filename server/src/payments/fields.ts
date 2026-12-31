import * as z from 'zod'
import { PAYMENT_EVENTS, PAYMENT_METHODS } from 'shopdesk-shared/orders'
import { pageQuery } from '../lib/list'

const { page, limit, order, q } = pageQuery

const filters = {
  q,
  type: z.enum(PAYMENT_EVENTS).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  // Moments, as the client knows where a day starts for the user
  from: z.iso.datetime().optional().describe('A moment, included'),
  to: z.iso.datetime().optional().describe('A moment, not included'),
}

export type PaymentFilters = z.output<z.ZodObject<typeof filters>>

export const paymentListQuery = z.object({
  ...filters,
  page,
  limit,
  order,
  sort: z.enum(['createdAt', 'amount']).default('createdAt'),
})

export const paymentExportQuery = z.object(filters)
