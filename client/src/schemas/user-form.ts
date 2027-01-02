import * as z from 'zod'
import { translationKey } from '@/lib/i18n'
import { email, optionalText, personName } from './fields'

// The same rules as the API's, in server/src/users/fields.ts, checked first
// here to show the messages next to the fields
export const userFormSchema = z.object({
  email,
  firstName: personName,
  lastName: personName,
  address: optionalText.optional(),
  phone: optionalText.optional(),
  role: z.string().min(1, translationKey('validation.roleRequired')),
  avatar: z.string().optional(),
  isActive: z.boolean(),
})
export type UserFormType = z.infer<typeof userFormSchema>

export const profileFormSchema = userFormSchema.omit({
  role: true,
  isActive: true,
})
export type ProfileFormType = z.infer<typeof profileFormSchema>
