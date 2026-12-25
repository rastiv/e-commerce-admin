import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import enCommon from '@/locales/en/common.json'
import bgCommon from '@/locales/bg/common.json'

// Each language is named in itself, so a visitor can find their own
// language whatever the interface is showing. These are not translated.
export const languages = [
  { code: 'en', name: 'English' },
  { code: 'bg', name: 'Български' },
] as const

export type Language = (typeof languages)[number]['code']

export const defaultNS = 'common'

// Both languages are bundled: with two languages the text is small, and
// bundling avoids a request and a flash of untranslated text on switch
export const resources = {
  en: { common: enCommon },
  bg: { common: bgCommon },
} as const

export const LANGUAGE_STORAGE_KEY = 'language'

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = i18n.resolvedLanguage ?? language
})

// Save only a language the user picked. A detected one is not saved, so
// the app keeps following the browser until the user makes a choice.
export function setLanguage(language: Language) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch (error) {
    console.warn('Failed to save the language:', error)
  }
  return i18n.changeLanguage(language)
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    defaultNS,
    ns: [defaultNS],
    // A regional code such as bg-BG is not in this list, so it resolves
    // to its base language, bg
    supportedLngs: languages.map(({ code }) => code),
    load: 'languageOnly',
    fallbackLng: 'en',
    detection: {
      // A saved choice wins; otherwise the browser's preferred language
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      // setLanguage saves the user's choice
      caches: [],
    },
    // React already escapes what it renders
    interpolation: { escapeValue: false },
  })

export default i18n
