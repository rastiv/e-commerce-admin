import { useTranslation } from 'react-i18next'

// The catalog's names follow the interface language. A language with no
// translations shows the default one.
export const useListLanguage = () => {
  const { i18n } = useTranslation()
  return i18n.resolvedLanguage ?? 'en'
}
