import * as z from 'zod'

export const brandFormSchema = z.object({
  name: z.string().min(2, 'Must be at least 2 characters'),
  url: z.string().optional(),
  description: z.string().optional(),
})
export type BrandFormType = z.infer<typeof brandFormSchema>
