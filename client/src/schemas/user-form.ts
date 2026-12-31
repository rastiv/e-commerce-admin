import * as z from 'zod'
import { translationKey } from '@/lib/i18n'
import { email, optionalText, personName } from './fields'

// The same rules as the API's, in server/src/users/fields.ts, checked first
// here to show the messages next to the fields
export const userBaseSchema = z.object({
  email,
  firstName: personName,
  lastName: personName,
  address: optionalText.optional(),
  phone: optionalText.optional(),
  role: z.string().min(1, translationKey('validation.roleRequired')),
  avatar: z.string().optional(),
  isActive: z.boolean(),
  password: z
    .string()
    .min(8, translationKey('validation.passwordTooShort'))
    .max(1024, translationKey('validation.tooLong'))
    .refine((password) => /[A-Z]/.test(password), {
      error: translationKey('validation.passwordUppercase'),
    })
    .refine((password) => /[a-z]/.test(password), {
      error: translationKey('validation.passwordLowercase'),
    })
    .refine((password) => /[0-9]/.test(password), {
      error: translationKey('validation.passwordDigit'),
    }),
  confirmPassword: z.string(),
})

export const userCreateFormSchema = userBaseSchema.refine(
  (data) => data.password === data.confirmPassword,
  {
    error: translationKey('validation.passwordsDoNotMatch'),
    path: ['confirmPassword'],
  },
)
export type UserCreateFormType = z.infer<typeof userCreateFormSchema>

export const userEditFormSchema = userBaseSchema.omit({
  password: true,
  confirmPassword: true,
})
export type UserEditFormType = z.infer<typeof userEditFormSchema>

export const changePasswordFormSchema = userBaseSchema
  .pick({
    password: true,
    confirmPassword: true,
  })
  .extend({
    sendEmail: z.boolean().optional(),
    // Your own password needs the current one too (PUT /api/profile/password)
    isOwnPassword: z.boolean(),
    currentPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: translationKey('validation.passwordsDoNotMatch'),
    path: ['confirmPassword'],
  })
  .refine((data) => !data.isOwnPassword || data.currentPassword !== '', {
    error: translationKey('validation.required'),
    path: ['currentPassword'],
  })
export type ChangePasswordFormType = z.infer<typeof changePasswordFormSchema>

export const profileFormSchema = userBaseSchema.omit({
  role: true,
  isActive: true,
  password: true,
  confirmPassword: true,
})
export type ProfileFormType = z.infer<typeof profileFormSchema>
