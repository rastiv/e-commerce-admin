import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { dayStart } from '@/lib/moments'
import type { Payment, PaymentTotals } from '@/types/payment'
import type { PaymentsPageSearchType } from '@/types/search'

type PaymentsPage = {
  data: Array<Payment>
  total: number
  totals: Array<PaymentTotals>
}

// The newest payments come first, unless the URL says otherwise
export const PAYMENTS_DEFAULT_SORT = {
  sort: 'createdAt',
  order: 'desc',
} as const

const toFilterParams = (search: PaymentsPageSearchType) => ({
  q: search.q || undefined,
  type: search.type,
  paymentMethod: search.paymentMethod,
  from: dayStart(search.from),
  // The API leaves this moment out, so the whole last day counts
  to: dayStart(search.to, 1),
})

export const paymentsQueryOptions = (search: PaymentsPageSearchType) =>
  queryOptions({
    queryKey: ['payments', search],
    queryFn: async () => {
      const { data } = await apiClient.get<PaymentsPage>('/payments', {
        params: {
          page: search._page,
          limit: search._limit,
          sort: search._sort ?? PAYMENTS_DEFAULT_SORT.sort,
          order: search._order ?? PAYMENTS_DEFAULT_SORT.order,
          ...toFilterParams(search),
        },
      })
      return data
    },
    placeholderData: keepPreviousData,
    // Anew on each visit, as an order may have been settled in the meantime
    staleTime: 0,
  })

// All that matches, and not only the page, from the first to the last
export const getAllPayments = async (
  search: PaymentsPageSearchType,
): Promise<Array<Payment>> => {
  const { data } = await apiClient.get<{ data: Array<Payment> }>(
    '/payments/export',
    { params: toFilterParams(search) },
  )
  return data.data
}
