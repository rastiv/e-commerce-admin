import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Discount, DiscountInput } from '@/types/discount'
import type { DiscountsPageSearchType } from '@/types/search'

type DiscountsPage = { data: Array<Discount>; total: number }
type OneDiscount = { discount: Discount }

// The newest discounts come first, unless the URL says otherwise
export const DISCOUNTS_DEFAULT_SORT = {
  sort: 'createdAt',
  order: 'desc',
} as const

// The table keeps its state in the URL as _page, _limit, _sort and _order
const toListParams = (search: DiscountsPageSearchType) => ({
  page: search._page,
  limit: search._limit,
  sort: search._sort ?? DISCOUNTS_DEFAULT_SORT.sort,
  order: search._order ?? DISCOUNTS_DEFAULT_SORT.order,
  q: search.q || undefined,
  status: search.status,
})

export const discountsQueryOptions = (search: DiscountsPageSearchType) =>
  queryOptions({
    queryKey: ['discounts', search],
    queryFn: async () => {
      const { data } = await apiClient.get<DiscountsPage>('/discounts', {
        params: toListParams(search),
      })
      return data
    },
    placeholderData: keepPreviousData,
  })

export const discountQueryOptions = (discountId: number) =>
  queryOptions({
    queryKey: ['discount', discountId],
    queryFn: async () => {
      const { data } = await apiClient.get<OneDiscount>(
        `/discounts/${discountId}`,
      )
      return data.discount
    },
  })

export const createDiscount = async (
  body: DiscountInput,
): Promise<Discount> => {
  const { data } = await apiClient.post<OneDiscount>('/discounts', body)
  return data.discount
}

export const editDiscount = async (
  discountId: number,
  body: Partial<DiscountInput>,
): Promise<Discount> => {
  const { data } = await apiClient.patch<OneDiscount>(
    `/discounts/${discountId}`,
    body,
  )
  return data.discount
}

export const deleteDiscount = async (discountId: number): Promise<void> => {
  await apiClient.delete(`/discounts/${discountId}`)
}
