import * as z from 'zod'
import { translationKey } from '@/lib/i18n'

// The same rules as the API's, in server/src/customers/fields.ts, checked
// first here to show the messages next to the fields
export const customerFormSchema = z.object({
  email: z.email(translationKey('validation.email')),
  firstName: z.string().min(2, translationKey('validation.nameTooShort')),
  lastName: z.string().min(2, translationKey('validation.nameTooShort')),
  country: z.string().min(2, translationKey('validation.countryRequired')),
  city: z.string().min(2, translationKey('validation.nameTooShort')),
  address: z.string().optional(),
  phone: z.string().optional(),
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
export type CustomerFormType = z.infer<typeof customerFormSchema>
