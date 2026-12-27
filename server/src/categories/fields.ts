import * as z from 'zod'

// The rules for category data that the API accepts. The client's form
// checks the same rules first. Unknown keys are dropped.

// A BCP 47 language tag, such as 'en', 'bg' or 'pt-BR'. The route checks
// that the language exists.
export const languageCode = z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)

// A category's name and description in one language. An empty or missing
// description is stored as NULL, and the app shows the default language's.
export const categoryTranslation = z.object({
  name: z.string().trim().min(2).max(100),
  description: z
    .string()
    .trim()
    .max(500)
    .nullish()
    .transform((value) => (value ? value : null)),
})

// A main category's id, or null for a main category itself. The route
// checks that the parent exists and is a main category.
const parentId = z
  .number()
  .int()
  .positive()
  .nullish()
  .transform((id) => id ?? null)

// The translations by language, such as { en: { name: 'Shoes' } }. The
// default language is required, which the route checks.
export const createCategoryBody = z.object({
  parentId,
  translations: z.record(languageCode, categoryTranslation),
})

// The new order of one level: the ids of every category under the parent,
// or of every main category when parentId is null, each once. The route
// checks that they are exactly that level.
export const categoryOrderBody = z.object({
  parentId: z.number().int().positive().nullable(),
  ids: z
    .array(z.number().int().positive())
    .min(1)
    .max(1000)
    .refine((ids) => new Set(ids).size === ids.length),
})

// Only the sent keys change. In translations, a language that is left out
// keeps its translation, and null removes it, except for the default one.
export const updateCategoryBody = z.object({
  parentId: parentId.optional(),
  translations: z
    .record(languageCode, categoryTranslation.nullable())
    .optional(),
})
