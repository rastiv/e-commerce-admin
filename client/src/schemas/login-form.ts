import * as z from 'zod'
import { translationKey } from '@/lib/i18n'

// Login only checks that there is a value. The password rules belong to
// the forms that set a password, and the server decides if it is right.
export const loginFormSchema = z.object({
  email: z.email(translationKey('validation.email')),
  password: z.string().min(1, translationKey('validation.required')),
})

export type LoginFormType = z.infer<typeof loginFormSchema>
