import { useSuspenseQuery } from '@tanstack/react-query'
import { languagesQueryOptions } from '@/api/languages'

// The languages a form shows, in their order: the active ones, which
// include the default language
export const useFormLanguages = () => {
  const { data } = useSuspenseQuery(languagesQueryOptions())
  const languages = data.filter((language) => language.isActive)
  const defaultLanguage =
    data.find((language) => language.isDefault)?.code ?? languages[0].code
  return { languages, defaultLanguage }
}
