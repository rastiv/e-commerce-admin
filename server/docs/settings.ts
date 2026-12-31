import * as z from 'zod'
import { CURRENCY_CODES } from 'shopdesk-shared/currencies'
import { langQuery } from '../src/lib/fields'
import { updateBody } from '../src/routes/settings'
import {
  MAX_SHIPPING_METHODS,
  createShippingMethodBody,
  shippingOrderBody,
  updateShippingMethodBody,
} from '../src/shipping/fields'
import { cents, id, listOf, moment, translations } from './schemas'
import type { RouteDocs } from './route'

const currency = z.enum(CURRENCY_CODES)

const settings = z
  .strictObject({
    shopName: z.string(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    address: z.string().nullable(),
    currency,
    vatRate: z
      .number()
      .int()
      .describe('Included in the prices, in hundredths of a percent'),
    vatNumber: z.string().nullable(),
    cashOnDeliveryActive: z.boolean(),
    cashOnDeliveryFee: cents,
    bankTransferActive: z.boolean(),
    bankHolder: z.string().nullable(),
    iban: z.string().nullable(),
    cardActive: z.boolean(),
    returnDays: z
      .number()
      .int()
      .describe('How long an order can be returned after its delivery'),
    updatedAt: moment,
  })
  .meta({ id: 'Settings' })

const shippingMethod = z
  .strictObject({
    id,
    name: z.string(),
    description: z.string().nullable(),
    price: cents,
    freeFrom: cents
      .nullable()
      .describe('Free for items of this total or more. `null` for never.'),
    isActive: z.boolean(),
    translations,
    createdAt: moment,
    updatedAt: moment,
  })
  .meta({ id: 'ShippingMethod' })

const shippingTag = 'Shipping methods'

export const settingsDocs: RouteDocs = {
  'GET /api/settings': {
    tag: 'Settings',
    summary: 'Get the settings of the shop',
    status: 200,
    response: z.strictObject({ settings }),
  },
  'GET /api/settings/currency': {
    tag: 'Settings',
    summary: 'Get the currency alone',
    description: 'For every role, as every role sees prices.',
    status: 200,
    response: z.strictObject({ currency }),
  },
  'PATCH /api/settings': {
    tag: 'Settings',
    summary: 'Edit the settings',
    description:
      'Only the sent fields change. Another currency converts nothing: 49.90 stays 49.90. A bank transfer needs both the holder and the IBAN. The orders so far keep the terms they were made with.',
    body: updateBody,
    example: { returnDays: 30 },
    status: 200,
    response: z.strictObject({ settings }),
  },
  'GET /api/shipping-methods': {
    tag: shippingTag,
    summary: 'List shipping methods',
    description: `All of them in their order, with no pages, as there are at most ${MAX_SHIPPING_METHODS}.`,
    query: langQuery,
    status: 200,
    response: listOf(shippingMethod),
  },
  'POST /api/shipping-methods': {
    tag: shippingTag,
    summary: 'Add a shipping method',
    description:
      'It goes last. The translation in the default language is required.',
    body: createShippingMethodBody,
    example: {
      price: 990,
      freeFrom: 15000,
      translations: {
        en: { name: 'Express delivery', description: 'The next working day' },
        bg: { name: 'Експресна доставка', description: 'До 1 работен ден' },
      },
    },
    status: 201,
    response: z.strictObject({ shippingMethod }),
    errors: ['method_limit'],
  },
  'PUT /api/shipping-methods/order': {
    tag: shippingTag,
    summary: 'Set the order of the shipping methods',
    description: 'Takes the id of every method, each once.',
    body: shippingOrderBody,
    example: { ids: [2, 1, 3, 4] },
    status: 204,
  },
  'PATCH /api/shipping-methods/:id': {
    tag: shippingTag,
    summary: 'Edit a shipping method',
    description:
      'Only the sent fields and languages change. `null` removes a translation, except the one in the default language.',
    body: updateShippingMethodBody,
    exampleId: 1,
    example: { price: 450 },
    status: 200,
    response: z.strictObject({ shippingMethod }),
  },
  'DELETE /api/shipping-methods/:id': {
    tag: shippingTag,
    summary: 'Delete a shipping method',
    description: 'Orders keep their copy of its name and price.',
    status: 204,
  },
}
