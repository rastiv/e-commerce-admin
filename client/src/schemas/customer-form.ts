import z from 'zod'

export const customerBaseSchema = z.object({
  email: z.string().email('Invalid email address'),
  firstName: z.string().min(2, 'Must be at least 2 characters'),
  lastName: z.string().min(2, 'Must be at least 2 characters'),
  country: z.string().min(2, 'Must select country'),
  city: z.string().min(2, 'Must be at least 2 characters'),
  address: z.string().optional(),
  phone: z.string().optional(),
  gender: z.enum(['male', 'female']).optional(),
  birthDate: z.date().optional(),
  isActive: z.boolean(),
  password: z
    .string()
    .min(8, 'Must be at least 8 characters')
    .refine((password) => /[A-Z]/.test(password), {
      message: 'Enter at least one upper case letter',
    })
    .refine((password) => /[a-z]/.test(password), {
      message: 'Enter at least one lower case letter',
    })
    .refine((password) => /[0-9]/.test(password), {
      message: 'Enter at least one digit',
    }),
  confirmPassword: z.string(),
})

export const customerCreateFormSchema = customerBaseSchema.refine(
  (data) => data.password === data.confirmPassword,
  {
    message: 'Passwords do NOT match',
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
    message: 'Passwords do NOT match',
    path: ['confirmPassword'],
  })
export type ChangePasswordFormType = z.infer<typeof changePasswordFormSchema>
