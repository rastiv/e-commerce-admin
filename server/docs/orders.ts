import * as z from 'zod'
import { COLOR_IDS } from 'shopdesk-shared/colors'
import { COUNTRY_CODES } from 'shopdesk-shared/countries'
import { CURRENCY_CODES } from 'shopdesk-shared/currencies'
import { DISCOUNT_TYPES } from 'shopdesk-shared/discounts'
import {
  ORDER_EVENTS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from 'shopdesk-shared/orders'
import { langQuery } from '../src/lib/fields'
import {
  createOrderBody,
  paymentBody,
  returnBody,
  statusBody,
  updateOrderBody,
} from '../src/orders/fields'
import { listQuery } from '../src/orders/list'
import { cents, id, listOf, moment } from './schemas'
import type { RouteDocs } from './route'

// What both the list and the page of an order have
const common = {
  id: id.describe('Also the number that the customer sees'),
  customerId: id,
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  status: z.enum(ORDER_STATUSES),
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentStatus: z.enum(PAYMENT_STATUSES),
  total: cents.describe('With the shipping, the payment fee and the discount'),
  returnedTotal: cents.describe('What the returned items cost the customer'),
  balance: cents.describe(
    'Above 0 is still to be paid, below 0 to be refunded',
  ),
  isCompleted: z
    .boolean()
    .describe('Delivered, settled, and past the time for a return'),
  currency: z.enum(CURRENCY_CODES),
  discountCode: z.string().nullable(),
  createdAt: moment,
  updatedAt: moment,
}

const listItem = z
  .strictObject({
    ...common,
    itemCount: z.number().int().describe('How many pieces, over all the items'),
  })
  .meta({ id: 'OrderListItem' })

const orderItem = z
  .strictObject({
    id,
    variantId: id.nullable().describe('`null` once the variant is deleted'),
    productId: id.nullable(),
    name: z.string().describe('As it was when it was ordered'),
    sku: z.string(),
    color: z.enum(COLOR_IDS).nullable(),
    size: z.string().nullable(),
    price: cents.describe('Of one piece, when it was ordered'),
    quantity: z.number().int(),
    returnedQuantity: z.number().int(),
  })
  .meta({ id: 'OrderItem' })

const orderEvent = z
  .strictObject({
    id,
    type: z.enum(ORDER_EVENTS),
    userName: z
      .string()
      .nullable()
      .describe('`null` for the customer or the shop itself'),
    details: z
      .strictObject({
        amount: cents.optional(),
        items: z
          .array(
            z.strictObject({ sku: z.string(), quantity: z.number().int() }),
          )
          .optional()
          .describe('The pieces that came back'),
        fields: z.array(z.string()).optional().describe('What an edit changed'),
      })
      .nullable(),
    createdAt: moment,
  })
  .meta({ id: 'OrderEvent' })

const order = z
  .strictObject({
    ...common,
    version: z
      .number()
      .int()
      .describe('Goes up with each change. Send it back with yours.'),
    phone: z.string().nullable(),
    country: z.enum(COUNTRY_CODES),
    city: z.string(),
    postalCode: z.string().nullable(),
    address: z.string().nullable(),
    shippingMethodId: id.nullable().describe('`null` once it is deleted'),
    shippingName: z.string(),
    vatRate: z
      .number()
      .int()
      .describe('Included in the prices, in hundredths of a percent'),
    itemsTotal: cents.describe('Before the discount'),
    discountId: id.nullable(),
    discountType: z.enum(DISCOUNT_TYPES).nullable(),
    discountValue: z
      .number()
      .int()
      .nullable()
      .describe('Percent, or cents for an `amount`'),
    discountTotal: cents.describe('What the code took off the items'),
    shippingPrice: cents,
    paymentFee: cents,
    paidTotal: cents,
    refundedTotal: cents,
    returnDays: z.number().int(),
    returnUntil: moment
      .nullable()
      .describe('The last moment for a return, once it is delivered'),
    note: z.string().nullable(),
    processedAt: moment.nullable(),
    packedAt: moment.nullable(),
    shippedAt: moment.nullable(),
    deliveredAt: moment.nullable(),
    cancelledAt: moment.nullable(),
    returnedAt: moment.nullable().describe('The last return'),
    paidAt: moment.nullable(),
    refundedAt: moment.nullable(),
    items: z.array(orderItem),
    events: z.array(orderEvent).describe('The history, from the first'),
  })
  .meta({ id: 'Order' })

const tag = 'Orders'
const answer = z.strictObject({ order })

export const orderDocs: RouteDocs = {
  'GET /api/orders': {
    tag,
    summary: 'List orders',
    description:
      '`q` searches the number, the name and the email. The status `completed` is worked out: such orders are left out of `delivered`. `refund_due` finds the orders with money to give back.',
    query: listQuery,
    status: 200,
    response: listOf(listItem),
  },
  'GET /api/orders/filters': {
    tag,
    summary: 'What the list can be filtered by',
    query: langQuery,
    status: 200,
    response: z.strictObject({
      shippingMethods: z.array(z.strictObject({ id, name: z.string() })),
      discounts: z.array(z.strictObject({ id, code: z.string() })),
      maxTotal: cents.describe('The highest total of an order'),
    }),
  },
  'GET /api/orders/:id': {
    tag,
    summary: 'Get an order',
    description: 'With its items and its history.',
    query: langQuery,
    status: 200,
    response: answer,
  },
  'POST /api/orders': {
    tag,
    summary: 'Place an order',
    description:
      'As a storefront does. Send either a `customerId` or an `email`: an email that no customer has makes a guest. The API works out all the money and takes the stock.',
    body: createOrderBody,
    example: {
      email: 'emil.varga@example.com',
      shippingMethodId: 1,
      paymentMethod: 'cash_on_delivery',
      firstName: 'Emil',
      lastName: 'Varga',
      phone: '+359 2 555 0142',
      country: 'BG',
      city: 'Sofia',
      postalCode: '1000',
      address: '12 Example Street',
      items: [{ variantId: 1, quantity: 1 }],
    },
    status: 201,
    response: answer,
    errors: ['out_of_stock', 'discount_refused'],
  },
  'PATCH /api/orders/:id': {
    tag,
    summary: 'Edit an order',
    description:
      'Everything while the order is `new`, and later only the `note`. The items are sent whole: one with its `id` keeps its price, one with a `variantId` is new, and one left out is removed.',
    body: updateOrderBody,
    exampleId: 1000,
    example: { note: 'Call before the delivery' },
    status: 200,
    response: answer,
    errors: ['order_changed', 'order_locked', 'out_of_stock'],
  },
  'POST /api/orders/:id/status': {
    tag,
    summary: 'Move an order forward',
    description:
      '`new`, `processing`, `packed`, `shipped`, `delivered`, one step at a time, or `cancelled` before it is shipped, which puts the stock back.',
    body: statusBody,
    exampleId: 1000,
    example: { status: 'processing' },
    status: 200,
    response: answer,
    errors: ['order_changed', 'status_not_allowed'],
  },
  'POST /api/orders/:id/returns': {
    tag,
    summary: 'Take items back',
    description:
      'Some or all pieces of a shipped order, until the time for a return ends. They go back in stock.',
    body: returnBody,
    exampleId: 985,
    example: { items: [{ id: 1720, quantity: 1 }] },
    status: 200,
    response: answer,
    errors: ['order_changed', 'status_not_allowed', 'return_expired'],
  },
  'POST /api/orders/:id/payment': {
    tag,
    summary: 'Settle the balance',
    description:
      '`pay` takes what is due and `refund` gives back what is owed. The API knows the amount. The permission is apart from editing, so whoever takes the items back does not give the money back.',
    body: paymentBody,
    exampleId: 1000,
    example: { action: 'pay' },
    status: 200,
    response: answer,
    errors: ['order_changed', 'nothing_due'],
  },
  'DELETE /api/orders/:id': {
    tag,
    summary: 'Delete an order',
    description: 'Only a cancelled one that was never paid.',
    status: 204,
    errors: ['order_not_cancelled', 'has_payments', 'order_changed'],
  },
}
