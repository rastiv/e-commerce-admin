import * as z from 'zod'
import { translationKey } from '@/lib/i18n'
import { email, optionalText, personName } from './fields'

// The same rules as the API's, in server/src/customers/fields.ts, checked
// first here to show the messages next to the fields
const details = z.object({
  email,
  firstName: personName,
  lastName: personName,
  phone: optionalText.optional(),
  gender: z.enum(['male', 'female']).optional(),
  birthDate: z
    .date()
    // Checked against the time of each check, not of the page load
    .refine((date) => date <= new Date(), {
      error: translationKey('validation.dateInFuture'),
    })
    .optional(),
  isActive: z.boolean(),
})
export const customerDetailsSchema = details
export type CustomerDetailsFormType = z.infer<typeof customerDetailsSchema>

type AddressValues = { country: string; city: string; address?: string }
const hasAddress = ({ country, city, address }: AddressValues) =>
  Boolean(country || city || address)
// Checked together with the other fields, not only once they are valid
const when = () => true

// A new customer may have no address, but one that is started needs its
// country and city
export const customerFormSchema = details
  .extend({
    country: z.string(),
    // Required only with an address, below
    city: z.string().trim().max(100, translationKey('validation.tooLong')),
    address: optionalText.optional(),
  })
  .refine((values) => !hasAddress(values) || Boolean(values.country), {
    path: ['country'],
    error: translationKey('validation.countryRequired'),
    when,
  })
  .refine((values) => !hasAddress(values) || values.city.trim().length >= 2, {
    path: ['city'],
    error: translationKey('validation.nameTooShort'),
    when,
  })
export type CustomerFormType = z.infer<typeof customerFormSchema>

export const addressFormSchema = z.object({
  firstName: personName,
  lastName: personName,
  phone: optionalText,
  country: z.string().min(1, translationKey('validation.countryRequired')),
  city: personName,
  postalCode: z.string().trim().max(20, translationKey('validation.tooLong')),
  address: optionalText,
})
export type AddressFormType = z.infer<typeof addressFormSchema>
