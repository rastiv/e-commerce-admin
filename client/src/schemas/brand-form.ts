import * as z from 'zod'
import { translationKey } from '@/lib/i18n'

export const brandFormSchema = z.object({
  name: z.string().min(2, translationKey('validation.nameTooShort')),
  url: z.string().optional(),
  description: z.string().optional(),
})
export type BrandFormType = z.infer<typeof brandFormSchema>
