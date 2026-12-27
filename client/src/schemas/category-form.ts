import * as z from 'zod'
import { translationKey } from '@/lib/i18n'
import type { CatalogLanguage } from '@/types/language'
import type { CategoryBody, CategoryDetails } from '@/types/category'

// The same rules as the API's, in server/src/categories/fields.ts, checked
// first here to show the messages next to the fields

// No parent, in the form: a main category
export const NO_PARENT = 'none'

const translation = z.object({
  name: z.string().trim().max(100, translationKey('validation.tooLong')),
  description: z.string().trim().max(500, translationKey('validation.tooLong')),
})

// One translation for each active language, by code. An empty name means
// no translation, which only the default language must have. A language
// with a description needs a name too.
export const categoryFormSchema = (defaultLanguage: string) =>
  z
    .object({
      // NO_PARENT or a main category's id, as Select keeps text
      parentId: z.string(),
      translations: z.record(z.string(), translation),
    })
    .superRefine(({ translations }, ctx) => {
      for (const [code, { name, description }] of Object.entries(
        translations,
      )) {
        const required = code === defaultLanguage || description !== ''
        if (name === '' && !required) continue
        if (name.length < 2) {
          ctx.addIssue({
            code: 'custom',
            path: ['translations', code, 'name'],
            message:
              name === ''
                ? translationKey('validation.required')
                : translationKey('validation.nameTooShort'),
          })
        }
      }
    })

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
    translations: Object.fromEntries(
      languages.map(({ code }) => {
        const existing = category?.translations[code]
        return [
          code,
          {
            name: existing?.name ?? '',
            description: existing?.description ?? '',
          },
        ]
      }),
    ),
  }
}

// What the API takes. A language with no name sends no translation, or
// null to remove the one the category had. The languages the form does not
// show, such as an inactive one, keep their translations.
export const toCategoryBody = (
  values: CategoryFormType,
  existing: Record<string, unknown> = {},
): CategoryBody => {
  const translations: CategoryBody['translations'] = {}
  for (const [code, { name, description }] of Object.entries(
    values.translations,
  )) {
    if (name) {
      translations[code] = { name, description: description || null }
    } else if (code in existing) {
      translations[code] = null
    }
  }
  return {
    parentId: values.parentId === NO_PARENT ? null : Number(values.parentId),
    translations,
  }
}
