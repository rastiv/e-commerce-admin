import { useSuspenseQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { languagesQueryOptions } from '@/api/languages'

// The catalog's names follow the interface language. A language with no
// translations shows the default one.
export const useListLanguage = () => {
  const { i18n } = useTranslation()
  return i18n.resolvedLanguage ?? 'en'
}

// The languages a form shows, in their order: the active ones, which
// include the default language
export const useFormLanguages = () => {
  const { data } = useSuspenseQuery(languagesQueryOptions())
  const languages = data.filter((language) => language.isActive)
  const defaultLanguage =
    data.find((language) => language.isDefault)?.code ?? languages[0].code
  return { languages, defaultLanguage }
}
