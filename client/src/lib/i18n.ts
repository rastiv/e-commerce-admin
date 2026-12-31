import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import enCommon from '@/locales/en/common.json'
import enDashboard from '@/locales/en/dashboard.json'
import enUsers from '@/locales/en/users.json'
import enCustomers from '@/locales/en/customers.json'
import enBrands from '@/locales/en/brands.json'
import enLanguages from '@/locales/en/languages.json'
import enCategories from '@/locales/en/categories.json'
import enProducts from '@/locales/en/products.json'
import enOrders from '@/locales/en/orders.json'
import enPayments from '@/locales/en/payments.json'
import enDiscounts from '@/locales/en/discounts.json'
import enSettings from '@/locales/en/settings.json'
import bgCommon from '@/locales/bg/common.json'
import bgDashboard from '@/locales/bg/dashboard.json'
import bgUsers from '@/locales/bg/users.json'
import bgCustomers from '@/locales/bg/customers.json'
import bgBrands from '@/locales/bg/brands.json'
import bgLanguages from '@/locales/bg/languages.json'
import bgCategories from '@/locales/bg/categories.json'
import bgProducts from '@/locales/bg/products.json'
import bgOrders from '@/locales/bg/orders.json'
import bgPayments from '@/locales/bg/payments.json'
import bgDiscounts from '@/locales/bg/discounts.json'
import bgSettings from '@/locales/bg/settings.json'
import type { ParseKeys } from 'i18next'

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
  en: {
    common: enCommon,
    dashboard: enDashboard,
    users: enUsers,
    customers: enCustomers,
    brands: enBrands,
    languages: enLanguages,
    categories: enCategories,
    products: enProducts,
    orders: enOrders,
    payments: enPayments,
    discounts: enDiscounts,
    settings: enSettings,
  },
  bg: {
    common: bgCommon,
    dashboard: bgDashboard,
    users: bgUsers,
    customers: bgCustomers,
    brands: bgBrands,
    languages: bgLanguages,
    categories: bgCategories,
    products: bgProducts,
    orders: bgOrders,
    payments: bgPayments,
    discounts: bgDiscounts,
    settings: bgSettings,
  },
} as const

// A key in the common namespace, such as 'nav.users'
export type CommonKey = ParseKeys<typeof defaultNS>

// Marks a translation key that is kept as data and translated later,
// such as a Zod message or a breadcrumb label. The type check catches a
// misspelled key here, where it is written.
export function translationKey<TKey extends CommonKey>(key: TKey): TKey {
  return key
}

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
    ns: Object.keys(resources.en),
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

// For the start page, which is only in English. It shares the texts, but not
// the language, so the language of the panel stays as it is.
export const englishI18n = i18n.cloneInstance({ lng: 'en' })

export default i18n
