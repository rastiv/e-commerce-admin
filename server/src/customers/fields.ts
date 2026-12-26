import * as z from 'zod'
import { COUNTRY_CODES } from 'e-commerce-shared/countries'
import { GENDERS } from '../db/schema'
import { email, optionalText, personName } from '../lib/fields'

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

export const customerFields = {
  email,
  firstName: personName,
  lastName: personName,
  country: z.enum(COUNTRY_CODES),
  city: z.string().trim().min(2).max(100),
  address: optionalText,
  phone: optionalText,
  gender: z
    .enum(GENDERS)
    .nullish()
    .transform((value) => value ?? null),
  birthDate: birthDate.nullish().transform((value) => value ?? null),
  isActive: z.boolean(),
}
