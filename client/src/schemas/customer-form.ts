import * as z from 'zod'
import { translationKey } from '@/lib/i18n'

export const customerBaseSchema = z.object({
  email: z.email(translationKey('validation.email')),
  firstName: z.string().min(2, translationKey('validation.nameTooShort')),
  lastName: z.string().min(2, translationKey('validation.nameTooShort')),
  country: z.string().min(2, translationKey('validation.countryRequired')),
  city: z.string().min(2, translationKey('validation.nameTooShort')),
  address: z.string().optional(),
  phone: z.string().optional(),
  gender: z.enum(['male', 'female']).optional(),
  birthDate: z.date().optional(),
  isActive: z.boolean(),
  password: z
    .string()
    .min(8, translationKey('validation.passwordTooShort'))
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

export const customerCreateFormSchema = customerBaseSchema.refine(
  (data) => data.password === data.confirmPassword,
  {
    error: translationKey('validation.passwordsDoNotMatch'),
    path: ['confirmPassword'],
  },
)
export type CustomerCreateFormType = z.infer<typeof customerCreateFormSchema>

export const customerEditFormSchema = customerBaseSchema.omit({
  password: true,
  confirmPassword: true,
})
export type CustomerEditFormType = z.infer<typeof customerEditFormSchema>

export const changePasswordFormSchema = customerBaseSchema
  .pick({
    password: true,
    confirmPassword: true,
  })
  .extend({ sendEmail: z.boolean().optional() })
  .refine((data) => data.password === data.confirmPassword, {
    error: translationKey('validation.passwordsDoNotMatch'),
    path: ['confirmPassword'],
  })
export type ChangePasswordFormType = z.infer<typeof changePasswordFormSchema>
