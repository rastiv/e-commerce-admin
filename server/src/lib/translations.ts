import { sql } from 'drizzle-orm'
import { languages } from '../db/schema'
import type { getDb } from '../db'

// What the translated items of the catalog share: categories and products

type Db = ReturnType<typeof getDb>

export type Translation = { name: string; description: string | null }

// The code of the default language, for a query
export const defaultLanguage = sql`(SELECT ${languages.code} FROM ${languages} WHERE ${languages.isDefault} = 1)`

// The fields that break a language rule: a language that does not exist,
// or no translation in the default language
export const languageErrors = async (
  db: Db,
  translations: Record<string, unknown>,
) => {
  const rows = await db
    .select({ code: languages.code, isDefault: languages.isDefault })
    .from(languages)
    .all()
  const known = new Set(rows.map((row) => row.code))
  const errors = Object.keys(translations)
    .filter((code) => !known.has(code))
    .map((code) => `translations.${code}`)
  const defaultCode = rows.find((row) => row.isDefault)?.code
  if (defaultCode && !translations[defaultCode]) {
    errors.push(`translations.${defaultCode}.name`)
  }
  return errors
}

// The translations after a PATCH, where null removes a language, with what
// to write and what to delete
export const applyTranslationChanges = (
  current: Record<string, Translation>,
  changes: Record<string, Translation | null>,
) => {
  const translations = { ...current }
  const changed: Record<string, Translation> = {}
  const removed: Array<string> = []
  for (const [language, translation] of Object.entries(changes)) {
    if (translation) {
      translations[language] = translation
      changed[language] = translation
    } else {
      delete translations[language]
      removed.push(language)
    }
  }
  return { translations, changed, removed }
}
