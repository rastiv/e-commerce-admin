import { sql } from 'drizzle-orm'
import { languages } from '../db/schema'
import { toSearch } from './search'
import type { SQL } from 'drizzle-orm'
import type { Db } from '../db'

// What the items with translations share: categories, products and shipping
// methods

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

// The rows of a translations table, as the SELECT of an INSERT, with the
// columns in the order of the schema. They are bound as one JSON text, so a
// statement has the same few parameters however many languages there are, as
// D1 allows only 100. "WHERE true" keeps SQLite from reading ON CONFLICT as
// part of a join.
export const translationsOf = (
  itemId: number | SQL,
  translations: Record<string, Translation>,
) =>
  sql`SELECT ${itemId}, key, value ->> 'name', value ->> 'description' FROM json_each(${JSON.stringify(translations)}) WHERE true`

// For a table that also has the name in lower case, to search by
export const searchedTranslationsOf = (
  itemId: number | SQL,
  translations: Record<string, Translation>,
) => {
  const rows = Object.entries(translations).map(([language, translation]) => ({
    language,
    ...translation,
    search: toSearch(translation.name),
  }))
  return sql`SELECT ${itemId}, value ->> 'language', value ->> 'name', value ->> 'description', value ->> 'search' FROM json_each(${JSON.stringify(rows)}) WHERE true`
}

// What a row that is already there takes from the new one
export const replacedTranslation = {
  name: sql`excluded.name`,
  description: sql`excluded.description`,
}
export const replacedSearchedTranslation = {
  ...replacedTranslation,
  search: sql`excluded.search`,
}
