import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Category, CategoryBody, CategoryDetails } from '@/types/category'

export type CategoryPage = { data: Array<Category>; total: number }

// How many categories one request brings: a shop may have thousands, so
// the tree loads a level, or a search, a part at a time
export const PAGE_SIZE = 50
// The choices for the main category field
const OPTIONS_SIZE = 20

const getPage = async (params: Record<string, string | number>) => {
  const { data } = await apiClient.get<CategoryPage>('/categories', { params })
  return data
}

// The next page while some of the level is not loaded yet
const nextPage = (last: CategoryPage, pages: Array<CategoryPage>) =>
  pages.length * PAGE_SIZE < last.total ? pages.length + 1 : undefined

// One level of the tree in its order: the main categories when parentId is
// null, or a main category's subcategories
export const categoryLevelQueryOptions = (
  lang: string,
  parentId: number | null,
) =>
  infiniteQueryOptions({
    queryKey: ['categories', 'level', { lang, parentId }],
    queryFn: ({ pageParam }) =>
      getPage({
        parentId: parentId ?? 'none',
        sort: 'position',
        page: pageParam,
        limit: PAGE_SIZE,
        lang,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  })

// The categories of every level whose name has the text, by name. The
// server searches, so the tree need not load every category.
export const categorySearchQueryOptions = (lang: string, q: string) =>
  infiniteQueryOptions({
    queryKey: ['categories', 'search', { lang, q }],
    queryFn: ({ pageParam }) =>
      getPage({ q, sort: 'name', page: pageParam, limit: PAGE_SIZE, lang }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  })

// The main categories a category may go under: the first ones in their
// order, or those whose name has the text, by name
export const mainCategoryOptionsQueryOptions = (lang: string, q: string) =>
  queryOptions({
    queryKey: ['categories', 'options', { lang, q }],
    queryFn: () =>
      getPage({
        parentId: 'none',
        ...(q ? { q, sort: 'name' } : { sort: 'position' }),
        limit: OPTIONS_SIZE,
        lang,
      }),
  })

// Under its main category, as two may have a subcategory of the same name
const toOption = ({ id, name, parent }: Category) => ({
  id,
  label: parent ? `${parent.name} › ${name}` : name,
})

// The choices for a category filter: the main categories in their order,
// or the categories of every level whose name has the text, by name
export const categoryOptionsQueryOptions = (lang: string, q: string) => ({
  queryKey: ['categories', 'filter', { lang, q }],
  queryFn: async () => {
    const { data } = await getPage({
      ...(q ? { q, sort: 'name' } : { parentId: 'none', sort: 'position' }),
      limit: OPTIONS_SIZE,
      lang,
    })
    return data.map(toOption)
  },
})

// The choices for a product's main category
export const mainCategoryChoicesQueryOptions = (lang: string, q: string) => ({
  queryKey: ['categories', 'main-choices', { lang, q }],
  queryFn: async () => {
    const { data } = await getPage({
      parentId: 'none',
      ...(q ? { q, sort: 'name' } : { sort: 'position' }),
      limit: OPTIONS_SIZE,
      lang,
    })
    return data.map(toOption)
  },
})

// The choices for a product's subcategories: those of its main category,
// or those of any main category whose name has the text. The API cannot
// leave the main categories out of a search, so they are dropped here.
export const subcategoryChoicesQueryOptions = (
  lang: string,
  q: string,
  mainCategoryId: number | null,
) =>
  queryOptions({
    queryKey: ['categories', 'subcategories', { lang, q, mainCategoryId }],
    queryFn: async () => {
      const { data } = await getPage({
        ...(q
          ? { q, sort: 'name', limit: 2 * OPTIONS_SIZE }
          : { parentId: mainCategoryId ?? 0, sort: 'position', limit: 100 }),
        lang,
      })
      return data.filter(({ parentId }) => parentId !== null)
    },
    enabled: q !== '' || mainCategoryId !== null,
  })

export const categoryOptionQueryOptions = (
  lang: string,
  categoryId: number,
) => ({
  queryKey: ['categories', 'filter-option', { lang, categoryId }],
  queryFn: async () => toOption(await getCategory(categoryId, lang)),
})

// With its names in the language asked for, and all its translations
export const getCategory = async (
  categoryId: number,
  lang: string,
): Promise<CategoryDetails> => {
  const { data } = await apiClient.get<{ category: CategoryDetails }>(
    `/categories/${categoryId}`,
    { params: { lang } },
  )
  return data.category
}

export const categoryQueryOptions = (categoryId: number, lang: string) =>
  queryOptions({
    queryKey: ['category', { categoryId, lang }],
    queryFn: () => getCategory(categoryId, lang),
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

// Just before or just after another category of its level
export type CategoryMove = { id: number } & (
  { beforeId: number } | { afterId: number }
)

export const moveCategory = async ({
  id,
  ...place
}: CategoryMove): Promise<void> => {
  await apiClient.post(`/categories/${id}/move`, place)
}

export const deleteCategory = async (categoryId: number): Promise<void> => {
  await apiClient.delete(`/categories/${categoryId}`)
}
