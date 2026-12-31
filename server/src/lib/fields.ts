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

// A BCP 47 language tag, such as 'en', 'bg' or 'pt-BR'. The route checks
// that the language exists.
export const languageCode = z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)

// For the documentation: without it, the languages would show as made-up
// keys. Not `examples`, which zod leaves out for fields with a transform.
export const translationsExample = {
  example: { en: { name: 'Running', description: 'For the road' } },
}

// The language the names are shown in. Without one, the default language. One
// with no translations shows the default too.
export const langQuery = z.object({
  lang: languageCode
    .optional()
    .describe('The language of the names, or else the default one'),
})

// Money, in whole cents, up to 100,000.00
export const cents = z.number().int().min(0).max(10_000_000)
