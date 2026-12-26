import * as z from 'zod'

// The rules for brand data that the API accepts. The client's form checks
// the same rules first (client/src/schemas/brand-form.ts). Unknown keys are
// dropped.

// An empty or missing text is stored as NULL
const emptyToNull = (value: string | null | undefined) => (value ? value : null)

export const brandFields = {
  name: z.string().trim().min(2).max(100),
  // The brand's website. Only http and https, so a link in the app can
  // never run a javascript: URL.
  url: z
    .string()
    .trim()
    .max(200)
    .pipe(z.union([z.literal(''), z.url({ protocol: /^https?$/ })]))
    .nullish()
    .transform(emptyToNull),
  // The form's text area allows the same length
  description: z.string().trim().max(150).nullish().transform(emptyToNull),
}
