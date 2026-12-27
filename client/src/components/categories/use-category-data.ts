import { useSuspenseQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { categoriesQueryOptions } from '@/api/categories'
import { languagesQueryOptions } from '@/api/languages'
import { NO_PARENT } from '@/schemas/category-form'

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

// The parents a category may get: none, or a main category other than
// itself
export const useParentOptions = (exceptId?: number) => {
  const { t } = useTranslation('categories')
  const { data } = useSuspenseQuery(categoriesQueryOptions(useListLanguage()))
  return [
    { value: NO_PARENT, label: t('fields.noParent') },
    ...data
      .filter(
        (category) => category.parentId === null && category.id !== exceptId,
      )
      .map((category) => ({
        value: String(category.id),
        label: category.name,
      })),
  ]
}
