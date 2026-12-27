import { describe, expect, it } from 'vitest'
import {
  NO_PARENT,
  categoryFormSchema,
  toCategoryBody,
  toCategoryFormValues,
} from './category-form'
import type { CatalogLanguage } from '@/types/language'

const language = (code: string, position: number): CatalogLanguage => ({
  code,
  name: code,
  position,
  isDefault: position === 0,
  isActive: true,
  translationCount: 0,
  createdAt: '2026-01-05T08:00:00.000Z',
  updatedAt: '2026-01-05T08:00:00.000Z',
})

const LANGUAGES = [language('en', 0), language('bg', 1)]

const schema = categoryFormSchema('en')

// The messages by field, as the form shows them
const errorsOf = (value: unknown) => {
  const result = schema.safeParse(value)
  if (result.success) return {}
  return Object.fromEntries(
    result.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
  )
}

const values = (
  translations: Record<string, { name: string; description?: string }>,
  parentId = NO_PARENT,
) => ({
  parentId,
  translations: Object.fromEntries(
    Object.entries(translations).map(([code, t]) => [
      code,
      { name: t.name, description: t.description ?? '' },
    ]),
  ),
})

describe('categoryFormSchema', () => {
  it('needs a name in the default language only', () => {
    expect(
      errorsOf(values({ en: { name: 'Shoes' }, bg: { name: '' } })),
    ).toEqual({})
    expect(
      errorsOf(values({ en: { name: '  ' }, bg: { name: 'Обувки' } })),
    ).toEqual({ 'translations.en.name': 'validation.required' })
  })

  it('needs a name in a language that has a description', () => {
    expect(
      errorsOf(
        values({
          en: { name: 'Shoes' },
          bg: { name: '', description: 'За бягане' },
        }),
      ),
    ).toEqual({ 'translations.bg.name': 'validation.required' })
  })

  it('checks the length of names and descriptions', () => {
    expect(
      errorsOf(
        values({
          en: { name: 'S' },
          bg: { name: 'О'.repeat(101), description: 'x'.repeat(501) },
        }),
      ),
    ).toEqual({
      'translations.en.name': 'validation.nameTooShort',
      'translations.bg.name': 'validation.tooLong',
      'translations.bg.description': 'validation.tooLong',
    })
  })
})

describe('toCategoryFormValues', () => {
  it('gives a new category an empty translation in each language', () => {
    expect(toCategoryFormValues(LANGUAGES, undefined, 3)).toEqual({
      parentId: '3',
      translations: {
        en: { name: '', description: '' },
        bg: { name: '', description: '' },
      },
    })
  })

  it('fills in the translations a category has', () => {
    expect(
      toCategoryFormValues(LANGUAGES, {
        parentId: null,
        translations: { en: { name: 'Shoes', description: null } },
      }),
    ).toEqual({
      parentId: NO_PARENT,
      translations: {
        en: { name: 'Shoes', description: '' },
        bg: { name: '', description: '' },
      },
    })
  })
})

describe('toCategoryBody', () => {
  it('sends the languages with a name, and an empty description as null', () => {
    expect(
      toCategoryBody(values({ en: { name: 'Shoes' }, bg: { name: '' } }, '3')),
    ).toEqual({
      parentId: 3,
      translations: { en: { name: 'Shoes', description: null } },
    })
  })

  it('removes a translation whose name was cleared, and keeps the languages the form leaves out', () => {
    const existing = {
      en: { name: 'Shoes', description: null },
      bg: { name: 'Обувки', description: null },
      de: { name: 'Schuhe', description: null },
    }
    expect(
      toCategoryBody(
        values({
          en: { name: 'Shoes', description: 'All shoes' },
          bg: { name: '' },
        }),
        existing,
      ),
    ).toEqual({
      parentId: null,
      translations: {
        en: { name: 'Shoes', description: 'All shoes' },
        bg: null,
      },
    })
  })
})
