import * as z from 'zod'
import { COUNTRY_CODES } from 'shopdesk-shared/countries'
import {
  CUSTOMER_SEGMENTS,
  CUSTOMER_TYPES,
  MAX_ADDRESSES,
} from 'shopdesk-shared/customers'
import { GENDERS } from '../db/schema'
import { email, optionalText, personName } from '../lib/fields'
import { pageQuery, sortQuery } from '../lib/list'

// The rules for customer data that the API accepts. The client's forms
// check the same rules first (client/src/schemas/customer-form.ts).
// Unknown keys are dropped.

// A real calendar day as 'YYYY-MM-DD', from 1900 to today. Date.UTC rolls
// 2026-02-30 over to March, so the round trip catches days that do not
// exist. "Today" is UTC's, which is at most a day off from the visitor's.
const birthDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((text) => {
    const [year, month, day] = text.split('-').map(Number)
    const date = new Date(Date.UTC(year, month - 1, day))
    return (
      date.toISOString().slice(0, 10) === text &&
      year >= 1900 &&
      text <= new Date().toISOString().slice(0, 10)
    )
  })

// Who gets an order, and where. An order copies these.
export const addressFields = {
  firstName: personName,
  lastName: personName,
  phone: optionalText,
  country: z.enum(COUNTRY_CODES),
  city: z.string().trim().min(2).max(100),
  // Its format differs by country
  postalCode: z
    .string()
    .trim()
    .max(20)
    .nullish()
    .transform((value) => (value ? value : null)),
  address: optionalText,
}

export const customerFields = {
  email,
  firstName: personName,
  lastName: personName,
  phone: optionalText,
  gender: z
    .enum(GENDERS)
    .nullish()
    .transform((value) => value ?? null),
  birthDate: birthDate.nullish().transform((value) => value ?? null),
  isActive: z.boolean(),
}

// The addresses are sent whole: one with its id is kept or changed, one
// without is new, and one that is left out is deleted
const addresses = z
  .array(
    z.object({
      id: z.number().int().positive().optional(),
      ...addressFields,
      isDefault: z.boolean().default(false),
    }),
  )
  .max(MAX_ADDRESSES)
  .refine(
    (list) =>
      !list.length || list.filter(({ isDefault }) => isDefault).length === 1,
  )
  .refine((list) => {
    const ids = list.flatMap(({ id }) => id ?? [])
    return new Set(ids).size === ids.length
  })
export type AddressInput = z.output<typeof addresses>[number]

export const createCustomerBody = z.object({
  ...customerFields,
  marketingConsent: z.boolean().default(false),
  addresses: addresses.default([]),
})

export const updateCustomerBody = z
  .object({ ...customerFields, addresses })
  .partial()
  .extend({
    // Only the customer can give a consent, in the shop. The panel may take
    // it back when the customer asks for that.
    marketingConsent: z.literal(false).optional(),
  })

export const customerListQuery = <TKey extends string>(
  sortColumns: Record<TKey, unknown>,
) =>
  z.object({
    ...pageQuery,
    sort: sortQuery(sortColumns),
    gender: z.enum(GENDERS).optional(),
    type: z.enum(CUSTOMER_TYPES).optional(),
    segment: z.enum(CUSTOMER_SEGMENTS).optional(),
    marketingConsent: z.enum(['true', 'false']).optional(),
  })
