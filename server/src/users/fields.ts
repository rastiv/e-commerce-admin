import * as z from 'zod'
import { ROLE_IDS } from 'e-commerce-shared/roles'
import { email, optionalText, personName } from '../lib/fields'

// The rules for user data that the API accepts. The client's forms check
// the same rules first (client/src/schemas/user-form.ts), to show the
// messages next to the fields. Unknown keys, such as a permissions list,
// are dropped.

export const userFields = {
  email,
  firstName: personName,
  lastName: personName,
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
