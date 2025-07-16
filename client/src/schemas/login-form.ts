import z from 'zod'

export const loginFormSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(7, 'Password must be at least 8 characters'),
})

export type LoginFormType = z.infer<typeof loginFormSchema>
