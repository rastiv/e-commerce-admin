import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { isISODate, parseISODate } from '@/lib/utils'
import type { Order } from '@/types/order'
import type { OrdersPageSearchType } from '@/types/search'

type OrdersPage = { data: Array<Order>; total: number }

// The newest orders come first, unless the URL says otherwise
export const ORDERS_DEFAULT_SORT = { sort: 'createdAt', order: 'desc' } as const

// The moment a day starts in the browser's time zone, or the day so many days
// later. The URL may hold anything, so a text that is no date is left out.
const dayStart = (day: string | undefined, daysLater = 0) => {
  if (!isISODate(day)) return undefined
  const date = parseISODate(day)
  date.setDate(date.getDate() + daysLater)
  return date.toISOString()
}

// The table keeps its state in the URL as _page, _limit, _sort and _order
const toListParams = (search: OrdersPageSearchType) => ({
  page: search._page,
  limit: search._limit,
  sort: search._sort ?? ORDERS_DEFAULT_SORT.sort,
  order: search._order ?? ORDERS_DEFAULT_SORT.order,
  q: search.q || undefined,
  status: search.status,
  paymentStatus: search.paymentStatus,
  customerId: search.customerId,
  from: dayStart(search.from),
  // The API leaves this moment out, so the whole last day counts
  to: dayStart(search.to, 1),
})

export const getOrders = async (
  search: OrdersPageSearchType,
): Promise<OrdersPage> => {
  const { data } = await apiClient.get<OrdersPage>('/orders', {
    params: toListParams(search),
  })
  return data
}

export const ordersQueryOptions = (search: OrdersPageSearchType) =>
  queryOptions({
    queryKey: ['orders', search],
    queryFn: () => getOrders(search),
    placeholderData: keepPreviousData,
  })

export const deleteOrder = async (orderId: number): Promise<void> => {
  await apiClient.delete(`/orders/${orderId}`)
}
