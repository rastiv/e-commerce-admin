import * as z from 'zod'
import { translationKey } from '@/lib/i18n'

// The same rules as the API's, in server/src/brands/fields.ts, checked
// first here to show the messages next to the fields
const httpUrl = z.url({ protocol: /^https?$/ })

export const brandFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, translationKey('validation.nameTooShort'))
    .max(100, translationKey('validation.tooLong')),
  // Empty, or an http or https link
  url: z
    .string()
    .trim()
    .max(200, translationKey('validation.tooLong'))
    .refine((value) => value === '' || httpUrl.safeParse(value).success, {
      error: translationKey('validation.url'),
    })
    .optional(),
  description: z
    .string()
    .max(150, translationKey('validation.tooLong'))
    .optional(),
})
export type BrandFormType = z.infer<typeof brandFormSchema>
