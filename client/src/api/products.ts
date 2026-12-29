import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Product, ProductBody, ProductDetails } from '@/types/product'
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

// With its names in the language asked for, and all its translations
export const getProduct = async (
  productId: number,
  lang: string,
): Promise<ProductDetails> => {
  const { data } = await apiClient.get<{ product: ProductDetails }>(
    `/products/${productId}`,
    { params: { lang } },
  )
  return data.product
}

export const productQueryOptions = (productId: number, lang: string) =>
  queryOptions({
    queryKey: ['product', { productId, lang }],
    queryFn: () => getProduct(productId, lang),
  })

// The number for the base SKU of a new product: one more than the highest
// id. A SKU made this way is free, unless another new product gets the same
// number at the same time, which the API then refuses.
export const nextProductNumberQueryOptions = () =>
  queryOptions({
    queryKey: ['next-product-number'],
    queryFn: async () => {
      const { data } = await apiClient.get<ProductsPage>('/products', {
        params: { sort: 'id', order: 'desc', limit: 1 },
      })
      return (data.data.at(0)?.id ?? 0) + 1
    },
  })

export const createProduct = async (
  body: ProductBody,
): Promise<ProductDetails> => {
  const { data } = await apiClient.post<{ product: ProductDetails }>(
    '/products',
    body,
  )
  return data.product
}

export const editProduct = async ({
  id,
  ...body
}: ProductBody & { id: number }): Promise<ProductDetails> => {
  const { data } = await apiClient.patch<{ product: ProductDetails }>(
    `/products/${id}`,
    body,
  )
  return data.product
}

export const deleteProduct = async (productId: number): Promise<void> => {
  await apiClient.delete(`/products/${productId}`)
}
