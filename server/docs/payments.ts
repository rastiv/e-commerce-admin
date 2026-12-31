import * as z from 'zod'
import { CURRENCY_CODES } from 'shopdesk-shared/currencies'
import { PAYMENT_EVENTS, PAYMENT_METHODS } from 'shopdesk-shared/orders'
import { paymentExportQuery, paymentListQuery } from '../src/payments/fields'
import { EXPORT_LIMIT } from '../src/routes/payments'
import { cents, id, listOf, moment } from './schemas'
import type { RouteDocs } from './route'

const payment = z
  .strictObject({
    id,
    orderId: id,
    customerId: id,
    firstName: z.string(),
    lastName: z.string(),
    type: z.enum(PAYMENT_EVENTS),
    paymentMethod: z.enum(PAYMENT_METHODS),
    amount: cents.describe('Above 0, also for a refund'),
    currency: z.enum(CURRENCY_CODES).describe('Of the order'),
    vatRate: z
      .number()
      .int()
      .describe('Of the order, in hundredths of a percent'),
    vat: cents.describe('The part of the amount that is VAT'),
    userName: z
      .string()
      .nullable()
      .describe('`null` for the customer, such as a card payment'),
    createdAt: moment,
  })
  .meta({ id: 'Payment' })

const totals = z
  .strictObject({
    currency: z.enum(CURRENCY_CODES),
    received: cents,
    refunded: cents,
    net: cents.describe('Received less refunded'),
    vat: cents.describe('The part of the net that is VAT'),
  })
  .meta({ id: 'PaymentTotals' })

const tag = 'Payments'

export const paymentDocs: RouteDocs = {
  'GET /api/payments': {
    tag,
    summary: 'List payments and refunds',
    description:
      'The journal over all the orders, which is only read: a payment is made through its order. `q` searches the number of the order, and the name and the email of the customer. By `amount`, a refund sorts as a number below 0.',
    query: paymentListQuery,
    status: 200,
    response: listOf(payment).extend({
      totals: z
        .array(totals)
        .describe('Over all the pages, one for each currency'),
    }),
  },
  'GET /api/payments/export': {
    tag,
    summary: 'Get all the payments for a file',
    description: `All that match, from the first to the last, up to ${EXPORT_LIMIT}. More are refused and not cut, as a file with missing rows looks whole.`,
    query: paymentExportQuery,
    status: 200,
    response: z.strictObject({ data: z.array(payment) }),
    errors: ['export_limit'],
  },
}
