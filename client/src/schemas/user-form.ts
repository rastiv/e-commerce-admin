import z from 'zod'

export const userBaseSchema = z.object({
  email: z.string().email('Invalid email address'),
  firstName: z.string().min(2, 'Must be at least 2 characters'),
  lastName: z.string().min(2, 'Must be at least 2 characters'),
  address: z.string().optional(),
  phone: z.string().optional(),
  role: z.string().min(1, 'Select user role'),
  permissions: z.array(z.string()),
  avatar: z.string().optional(),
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

export const userCreateFormSchema = userBaseSchema.refine(
  (data) => data.password === data.confirmPassword,
  {
    message: 'Passwords do NOT match',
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
  .extend({ sendEmail: z.boolean().optional() })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do NOT match',
    path: ['confirmPassword'],
  })
export type ChangePasswordFormType = z.infer<typeof changePasswordFormSchema>

export const profileFormSchema = userBaseSchema.omit({
  role: true,
  permissions: true,
  isActive: true,
  password: true,
  confirmPassword: true,
})
export type ProfileFormType = z.infer<typeof profileFormSchema>
