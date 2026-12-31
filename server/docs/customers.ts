import * as z from 'zod'
import { COUNTRY_CODES } from 'shopdesk-shared/countries'
import {
  CUSTOMER_SEGMENTS,
  LAPSED_DAYS,
  MAX_ADDRESSES,
  VIP_SPENT,
} from 'shopdesk-shared/customers'
import { createCustomerBody, updateCustomerBody } from '../src/customers/fields'
import { listQuery } from '../src/customers/list'
import { GENDERS } from '../src/db/schema'
import { cents, id, listOf, moment } from './schemas'
import type { RouteDocs } from './route'

const common = {
  id,
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string().nullable(),
  gender: z.enum(GENDERS).nullable(),
  birthDate: z.iso.date().nullable(),
  isActive: z.boolean(),
  registeredAt: moment.nullable().describe('`null` for a guest'),
  marketingConsentAt: moment
    .nullable()
    .describe('When the customer agreed to get advertising'),
  country: z
    .enum(COUNTRY_CODES)
    .nullable()
    .describe('Of the default address, or for a guest of the last order'),
  city: z.string().nullable().describe('From the same place as the country'),
  segment: z.enum(CUSTOMER_SEGMENTS).describe('Follows from the orders'),
  orderCount: z
    .number()
    .int()
    .describe('Without the cancelled and the wholly returned orders'),
  spent: cents.describe(
    'What the customer keeps of those orders, only in the shop’s currency',
  ),
  averageOrder: cents,
  lastOrderAt: moment.nullable(),
  createdAt: moment,
  updatedAt: moment,
}

const address = z
  .strictObject({
    id,
    firstName: z.string(),
    lastName: z.string(),
    phone: z.string().nullable(),
    country: z.enum(COUNTRY_CODES),
    city: z.string(),
    postalCode: z.string().nullable(),
    address: z.string().nullable(),
    isDefault: z.boolean(),
  })
  .meta({ id: 'CustomerAddress' })

const listItem = z.strictObject(common).meta({ id: 'CustomerListItem' })
const customer = z
  .strictObject({
    ...common,
    addresses: z.array(address).describe('Empty for a guest'),
  })
  .meta({ id: 'Customer' })

const tag = 'Customers'
const answer = z.strictObject({ customer })

export const customerDocs: RouteDocs = {
  'GET /api/customers': {
    tag,
    summary: 'List customers',
    description: `\`q\` searches the name, the email and the city. A customer is in the first segment that fits: \`no_orders\`, \`lapsed\` (no order for ${LAPSED_DAYS} days), \`vip\` (spent ${VIP_SPENT} cents or more), \`regular\` (two orders or more) and \`new\`.`,
    query: listQuery,
    status: 200,
    response: listOf(listItem),
  },
  'GET /api/customers/:id': {
    tag,
    summary: 'Get a customer',
    description: 'With the addresses.',
    status: 200,
    response: answer,
  },
  'POST /api/customers': {
    tag,
    summary: 'Register a customer',
    description: `With the email of a guest, the guest is registered and keeps the id and the orders. Up to ${MAX_ADDRESSES} addresses, all without an \`id\`. If there are any, exactly one is the default.`,
    body: createCustomerBody,
    example: {
      email: 'lena.fischer@example.com',
      firstName: 'Lena',
      lastName: 'Fischer',
      birthDate: '1992-04-18',
      isActive: true,
      marketingConsent: true,
      addresses: [
        {
          firstName: 'Lena',
          lastName: 'Fischer',
          country: 'DE',
          city: 'Hamburg',
          postalCode: '20095',
          address: '12 Example Street',
          isDefault: true,
        },
      ],
    },
    status: 201,
    response: answer,
    errors: ['email_taken'],
  },
  'PATCH /api/customers/:id': {
    tag,
    summary: 'Edit a customer',
    description:
      'Only the sent fields change. The addresses are sent whole: one with its `id` is kept or changed, one without is new, and one left out is deleted. If there are any, exactly one is the default. A guest cannot have any. The advertising consent can only be taken back here, as only the customer gives it.',
    body: updateCustomerBody,
    exampleId: 1,
    example: { phone: '+359 2 555 0142' },
    status: 200,
    response: answer,
    errors: ['email_taken'],
  },
  'DELETE /api/customers/:id': {
    tag,
    summary: 'Delete a customer',
    description: 'Only one without orders. Deactivate the others instead.',
    status: 204,
    errors: ['has_orders'],
  },
}
