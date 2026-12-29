import * as z from 'zod'
import { CURRENCY_CODES } from 'shopdesk-shared/currencies'
import { translationKey } from '@/lib/i18n'

const optionalText = z
  .string()
  .trim()
  .max(200, translationKey('validation.tooLong'))

// The same rules as the API's, in server/src/settings/fields.ts, checked
// first here to show the messages next to the fields
export const settingsFormSchema = z.object({
  shopName: z
    .string()
    .trim()
    .min(2, translationKey('validation.nameTooShort'))
    .max(100, translationKey('validation.tooLong')),
  // Empty, or an email address
  email: z
    .string()
    .trim()
    .max(254, translationKey('validation.tooLong'))
    .refine((value) => value === '' || z.email().safeParse(value).success, {
      error: translationKey('validation.email'),
    }),
  phone: optionalText,
  address: optionalText,
  currency: z.enum(CURRENCY_CODES),
})
export type SettingsFormType = z.infer<typeof settingsFormSchema>
