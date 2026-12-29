import * as z from 'zod'

// Rules for fields that several resources share, such as users and
// customers. Each resource lists its own fields in src/<resource>/fields.ts.

// Stored in lower case, so the unique index also ignores case
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email())

export const personName = z.string().trim().min(2).max(100)

// An empty or missing optional text is stored as NULL
export const optionalText = z
  .string()
  .trim()
  .max(200)
  .nullish()
  .transform((value) => (value ? value : null))

// Money, in whole cents, up to 100,000.00
export const cents = z.number().int().min(0).max(10_000_000)
