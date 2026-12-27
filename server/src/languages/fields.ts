import * as z from 'zod'
import { LANGUAGE_CODES } from 'shopdesk-shared/languages'

// The rules for language data that the API accepts. The client's form
// checks the same rules first. Unknown keys are dropped.

// Named in itself, such as Deutsch or 中文
const name = z.string().trim().min(1).max(50)

// The order of the languages in the forms
const position = z.number().int().min(0).max(999)

export const createLanguageBody = z.object({
  // One of the codes in shopdesk-shared/languages. It cannot change later,
  // as the translations point to it.
  code: z.enum(LANGUAGE_CODES),
  name,
  isActive: z.boolean().default(true),
  // After the last language when left out
  position: position.optional(),
})

// Only the sent keys change
export const updateLanguageBody = z.object({
  name: name.optional(),
  isActive: z.boolean().optional(),
  position: position.optional(),
  // Makes it the default language. The default changes only this way, by
  // making another language the default, so there is always one.
  isDefault: z.literal(true).optional(),
})

// Every language's code, in the new order. The positions become 0, 1, 2
// and so on.
export const languageOrderBody = z.object({
  codes: z
    .array(z.enum(LANGUAGE_CODES))
    .min(1)
    .refine((codes) => new Set(codes).size === codes.length),
})
