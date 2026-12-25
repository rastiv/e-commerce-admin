import { useTranslation } from 'react-i18next'
import { languages } from '@/lib/i18n'
import type { Language } from '@/lib/i18n'

// The active language. The component renders again when it changes.
export function useLanguage(): Language {
  const { i18n } = useTranslation()
  const resolved = i18n.resolvedLanguage
  return languages.find(({ code }) => code === resolved)?.code ?? 'en'
}
