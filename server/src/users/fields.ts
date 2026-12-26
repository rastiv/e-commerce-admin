import * as z from 'zod'
import { ROLE_IDS } from 'e-commerce-shared/roles'

// The rules for user data that the API accepts. The client's forms check
// the same rules first (client/src/schemas/user-form.ts), to show the
// messages next to the fields. Unknown keys, such as a permissions list,
// are dropped.

// An empty or missing optional text is stored as NULL
const optionalText = z
  .string()
  .trim()
  .max(200)
  .nullish()
  .transform((value) => (value ? value : null))

export const userFields = {
  // Stored in lower case (see src/db/schema.ts)
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().min(2).max(100),
  address: optionalText,
  phone: optionalText,
  role: z.enum(ROLE_IDS),
  // An avatar id such as 'office-lady'. The client has the list.
  avatar: z
    .string()
    .regex(/^[a-z0-9-]{0,50}$/)
    .nullish()
    .transform((value) => (value ? value : null)),
  isActive: z.boolean(),
}

// At least 8 characters, with an upper case letter, a lower case letter and
// a digit. The upper limit keeps hashing cheap.
export const password = z
  .string()
  .min(8)
  .max(1024)
  .regex(/[A-Z]/)
  .regex(/[a-z]/)
  .regex(/[0-9]/)
