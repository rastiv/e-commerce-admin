import * as z from 'zod'
import { translationKey } from '@/lib/i18n'
import { isLanguageCode } from '@/lib/languages'

// The same rules as the API's, in server/src/languages/fields.ts, checked
// first here to show the messages next to the fields

const name = z
  .string()
  .trim()
  .min(1, translationKey('validation.required'))
  .max(50, translationKey('validation.tooLong'))

export const languageCreateFormSchema = z.object({
  // A plain boolean, not a type guard: the form keeps '' before a choice
  code: z.string().refine((value): boolean => isLanguageCode(value), {
    error: translationKey('validation.languageRequired'),
  }),
  name,
})
export type LanguageCreateFormType = z.infer<typeof languageCreateFormSchema>

// A language's code cannot change, so only its name is edited here. Its
// status and whether it is the default change from the list.
export const languageEditFormSchema = z.object({ name })
export type LanguageEditFormType = z.infer<typeof languageEditFormSchema>
