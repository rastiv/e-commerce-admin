import * as z from 'zod'
import { translationKey } from '@/lib/i18n'
import { textOf } from '@/lib/rich-text'
import type { CatalogLanguage } from '@/types/language'

// The name and description of a category or a product in each language, as
// their forms keep them: by language code, with '' for a missing text

type Translation = { name: string; description: string }

export type TranslationValues = Record<string, Translation>

export const translationsSchema = (max: {
  name: number
  // In the characters that show, for a description in HTML
  description: number
  isHtml?: boolean
}) =>
  z.record(
    z.string(),
    z.object({
      name: z
        .string()
        .trim()
        .max(max.name, translationKey('validation.tooLong')),
      description: z
        .string()
        .trim()
        .refine(
          (text) =>
            (max.isHtml ? textOf(text) : text).length <= max.description,
          translationKey('validation.tooLong'),
        ),
    }),
  )

// An empty name means no translation, which only the default language must
// have. A language with a description needs a name too.
export const checkTranslations = (
  translations: TranslationValues,
  defaultLanguage: string,
  ctx: z.RefinementCtx,
) => {
  for (const [code, { name, description }] of Object.entries(translations)) {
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
}

// The existing translations in the active languages, or empty ones
export const toTranslationValues = (
  languages: Array<CatalogLanguage>,
  existing: Record<string, { name: string; description: string | null }> = {},
): TranslationValues =>
  Object.fromEntries(
    languages.map(({ code }) => {
      const translation = code in existing ? existing[code] : undefined
      return [
        code,
        {
          name: translation?.name ?? '',
          description: translation?.description ?? '',
        },
      ]
    }),
  )

// What the API takes. A language with no name sends no translation, or
// null to remove the one there was. The languages the form does not show,
// such as an inactive one, keep their translations.
export const toTranslationsBody = (
  values: TranslationValues,
  existing: Record<string, unknown> = {},
) => {
  const body: Record<
    string,
    { name: string; description: string | null } | null
  > = {}
  for (const [code, { name, description }] of Object.entries(values)) {
    if (name) {
      body[code] = { name, description: description || null }
    } else if (code in existing) {
      body[code] = null
    }
  }
  return body
}
