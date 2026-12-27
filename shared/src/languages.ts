// The languages the catalog's content can be written in, as ISO 639-1
// codes: the official languages of the EU, the other languages of Europe
// and some widely spoken ones. A language is added to the catalog by
// picking one of these, so the API accepts no made-up or misspelled code.
// The client shows each one by its name from Intl.DisplayNames.
export const LANGUAGE_CODES = [
  'ar',
  'be',
  'bg',
  'bs',
  'ca',
  'cs',
  'da',
  'de',
  'el',
  'en',
  'es',
  'et',
  'eu',
  'fi',
  'fr',
  'ga',
  'gl',
  'he',
  'hi',
  'hr',
  'hu',
  'hy',
  'is',
  'it',
  'ja',
  'ka',
  'ko',
  'lt',
  'lv',
  'mk',
  'mt',
  'nl',
  'no',
  'pl',
  'pt',
  'ro',
  'ru',
  'sk',
  'sl',
  'sq',
  'sr',
  'sv',
  'tr',
  'uk',
  'zh',
] as const

export type LanguageCode = (typeof LANGUAGE_CODES)[number]

export const isLanguageCode = (value: string): value is LanguageCode =>
  (LANGUAGE_CODES as ReadonlyArray<string>).includes(value)
