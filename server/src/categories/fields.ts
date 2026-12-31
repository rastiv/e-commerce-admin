import * as z from 'zod'
import { languageCode, translationsExample } from '../lib/fields'

// The rules for category data that the API accepts. The client's form
// checks the same rules first. Unknown keys are dropped.

// A category's name and description in one language. An empty or missing
// description is stored as NULL, and the app shows the default language's.
const categoryTranslation = z.object({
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
  translations: z
    .record(languageCode, categoryTranslation)
    .meta(translationsExample),
})

// Where a category moves within its level: just before or just after
// another category of the same level, one of the two. A level may be too
// long to send whole, so a move names only its neighbour. The route checks
// that the neighbour is in the same level.
const neighbourId = z.number().int().positive()
export const categoryMoveBody = z.union([
  z.strictObject({ beforeId: neighbourId }),
  z.strictObject({ afterId: neighbourId }),
])

// Only the sent keys change. In translations, a language that is left out
// keeps its translation, and null removes it, except for the default one.
export const updateCategoryBody = z.object({
  parentId: parentId.optional(),
  translations: z
    .record(languageCode, categoryTranslation.nullable())
    .optional()
    .meta(translationsExample),
})
