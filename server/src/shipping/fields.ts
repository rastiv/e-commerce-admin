import * as z from 'zod'
import { languageCode } from '../categories/fields'
import { cents } from '../lib/fields'

// The rules for shipping methods that the API accepts. The client's form
// checks the same rules first (client/src/schemas/shipping-form.ts).
// Unknown keys are dropped.

// The list has no pages, and visitors of the public demo can add to it
export const MAX_SHIPPING_METHODS = 20

const translation = z.object({
  name: z.string().trim().min(2).max(100),
  // Such as "1 to 2 working days". Empty or missing is stored as NULL.
  description: z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((value) => (value ? value : null)),
})

// Orders from this total ship free. null for a method that never does.
const freeFrom = cents
  .min(1)
  .nullish()
  .transform((value) => value ?? null)

// The route checks the languages: the default one is required
export const createShippingMethodBody = z.object({
  price: cents,
  freeFrom,
  isActive: z.boolean().default(true),
  translations: z.record(languageCode, translation),
})

// Only the sent keys change. A language that is left out keeps its
// translation, and null removes it, except for the default one.
export const updateShippingMethodBody = z.object({
  price: cents.optional(),
  freeFrom: freeFrom.optional(),
  isActive: z.boolean().optional(),
  translations: z.record(languageCode, translation.nullable()).optional(),
})

// Every method's id, in the new order
export const shippingOrderBody = z.object({
  ids: z
    .array(z.number().int().positive())
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length),
})

export const shippingListQuery = z.object({ lang: languageCode.optional() })
