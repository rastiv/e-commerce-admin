import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Product } from '@/types/product'
import type { ProductsPageSearchType } from '@/types/search'

type ProductsPage = { data: Array<Product>; total: number }

// The table keeps its state in the URL as _page, _limit, _sort and _order
const toListParams = (search: ProductsPageSearchType, lang: string) => ({
  page: search._page,
  limit: search._limit,
  sort: search._sort,
  order: search._order,
  q: search.q || undefined,
  categoryId: search.categoryId,
  brandId: search.brandId,
  audience: search.audience,
  color: search.color,
  inStock: search.inStock,
  lang,
})

export const getProducts = async (
  search: ProductsPageSearchType,
  lang: string,
): Promise<ProductsPage> => {
  const { data } = await apiClient.get<ProductsPage>('/products', {
    params: toListParams(search, lang),
  })
  return data
}

// The names come in the language asked for, so it is part of the key
export const productsQueryOptions = (
  search: ProductsPageSearchType,
  lang: string,
) =>
  queryOptions({
    queryKey: ['products', { search, lang }],
    queryFn: () => getProducts(search, lang),
    placeholderData: keepPreviousData,
  })

export const deleteProduct = async (productId: number): Promise<void> => {
  await apiClient.delete(`/products/${productId}`)
}
