import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { CatalogLanguage } from '@/types/language'
import type {
  LanguageCreateFormType,
  LanguageEditFormType,
} from '@/schemas/language-form'

type LanguagesList = { data: Array<CatalogLanguage>; total: number }

// Every language, in its order. There are at most as many as the codes in
// shopdesk-shared/languages, which fit in one page of the API.
export const getLanguages = async (): Promise<Array<CatalogLanguage>> => {
  const { data } = await apiClient.get<LanguagesList>('/languages', {
    params: { limit: 100, sort: 'position' },
  })
  return data.data
}

export const languagesQueryOptions = () =>
  queryOptions({
    queryKey: ['languages'],
    queryFn: getLanguages,
  })

// Added after the last language, and active
export const createLanguage = async ({
  code,
  name,
}: LanguageCreateFormType): Promise<CatalogLanguage> => {
  const { data } = await apiClient.post<{ language: CatalogLanguage }>(
    '/languages',
    { code, name },
  )
  return data.language
}

// The name, the status, or making it the default. Only the sent keys
// change.
export type LanguageChanges = Partial<LanguageEditFormType> & {
  isActive?: boolean
  isDefault?: true
}

export const editLanguage = async ({
  code,
  ...changes
}: LanguageChanges & { code: string }): Promise<CatalogLanguage> => {
  const { data } = await apiClient.patch<{ language: CatalogLanguage }>(
    `/languages/${code}`,
    changes,
  )
  return data.language
}

// Every language's code in the new order
export const reorderLanguages = async (
  codes: Array<string>,
): Promise<Array<CatalogLanguage>> => {
  const { data } = await apiClient.put<LanguagesList>('/languages/order', {
    codes,
  })
  return data.data
}

export const deleteLanguage = async (code: string): Promise<void> => {
  await apiClient.delete(`/languages/${code}`)
}
