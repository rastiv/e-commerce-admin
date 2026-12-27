import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Category, CategoryBody, CategoryDetails } from '@/types/category'

type CategoriesList = { data: Array<Category>; total: number }

// The most the API sends in one page
const PAGE_SIZE = 100

const getPage = async (lang: string, page: number) => {
  const { data } = await apiClient.get<CategoriesList>('/categories', {
    params: { page, limit: PAGE_SIZE, sort: 'position', lang },
  })
  return data
}

// Every category, in the order of its level, with its name in the
// language asked for. The tree shows them all at once, so a page past the first is fetched only when
// there are more than one page holds.
export const getCategories = async (lang: string): Promise<Array<Category>> => {
  const first = await getPage(lang, 1)
  const pages = Math.ceil(first.total / PAGE_SIZE)
  const rest = await Promise.all(
    Array.from({ length: Math.max(pages - 1, 0) }, (_, index) =>
      getPage(lang, index + 2),
    ),
  )
  return [first, ...rest].flatMap((page) => page.data)
}

export const categoriesQueryOptions = (lang: string) =>
  queryOptions({
    queryKey: ['categories', { lang }],
    queryFn: () => getCategories(lang),
  })

// In the default language, with all its translations
export const getCategory = async (
  categoryId: number,
): Promise<CategoryDetails> => {
  const { data } = await apiClient.get<{ category: CategoryDetails }>(
    `/categories/${categoryId}`,
  )
  return data.category
}

export const categoryQueryOptions = (categoryId: number) =>
  queryOptions({
    queryKey: ['category', { categoryId }],
    queryFn: () => getCategory(categoryId),
  })

export const createCategory = async (
  body: CategoryBody,
): Promise<CategoryDetails> => {
  const { data } = await apiClient.post<{ category: CategoryDetails }>(
    '/categories',
    body,
  )
  return data.category
}

export const editCategory = async ({
  id,
  ...body
}: CategoryBody & { id: number }): Promise<CategoryDetails> => {
  const { data } = await apiClient.patch<{ category: CategoryDetails }>(
    `/categories/${id}`,
    body,
  )
  return data.category
}

// The ids of every category of one level, in the new order: the main
// categories when parentId is null
export const reorderCategories = async (order: {
  parentId: number | null
  ids: Array<number>
}): Promise<void> => {
  await apiClient.put('/categories/order', order)
}

export const deleteCategory = async (categoryId: number): Promise<void> => {
  await apiClient.delete(`/categories/${categoryId}`)
}
