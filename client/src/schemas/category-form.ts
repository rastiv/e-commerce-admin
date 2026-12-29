import * as z from 'zod'
import {
  checkTranslations,
  toTranslationValues,
  toTranslationsBody,
  translationsSchema,
} from './translations'
import type { CatalogLanguage } from '@/types/language'
import type { CategoryBody, CategoryDetails } from '@/types/category'

// The same rules as the API's, in server/src/categories/fields.ts, checked
// first here to show the messages next to the fields

// No parent, in the form: a main category
export const NO_PARENT = 'none'

// One translation for each active language, by code
export const categoryFormSchema = (defaultLanguage: string) =>
  z
    .object({
      // NO_PARENT or a main category's id, as Select keeps text
      parentId: z.string(),
      translations: translationsSchema({ name: 100, description: 500 }),
    })
    .superRefine(({ translations }, ctx) =>
      checkTranslations(translations, defaultLanguage, ctx),
    )

export type CategoryFormType = z.infer<ReturnType<typeof categoryFormSchema>>

// The form's values: the category's translations in the active languages,
// or empty ones for a new category
export const toCategoryFormValues = (
  languages: Array<CatalogLanguage>,
  category?: Pick<CategoryDetails, 'parentId' | 'translations'>,
  parentId?: number,
): CategoryFormType => {
  const current = category?.parentId ?? parentId
  return {
    parentId: current ? String(current) : NO_PARENT,
    translations: toTranslationValues(languages, category?.translations),
  }
}

// What the API takes, given the translations the category had
export const toCategoryBody = (
  values: CategoryFormType,
  existing: Record<string, unknown> = {},
): CategoryBody => ({
  parentId: values.parentId === NO_PARENT ? null : Number(values.parentId),
  translations: toTranslationsBody(values.translations, existing),
})
