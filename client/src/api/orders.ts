import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { amountOf } from '@/lib/price'
import { dayStart } from '@/lib/moments'
import type { OrderStatus } from 'shopdesk-shared/orders'
import type { Order, OrderDetails } from '@/types/order'
import type { OrdersPageSearchType } from '@/types/search'

type OrdersPage = { data: Array<Order>; total: number }

// The newest orders come first, unless the URL says otherwise
export const ORDERS_DEFAULT_SORT = { sort: 'createdAt', order: 'desc' } as const

// The table keeps its state in the URL as _page, _limit, _sort and _order
const toListParams = (search: OrdersPageSearchType) => ({
  page: search._page,
  limit: search._limit,
  sort: search._sort ?? ORDERS_DEFAULT_SORT.sort,
  order: search._order ?? ORDERS_DEFAULT_SORT.order,
  q: search.q || undefined,
  status: search.status,
  paymentStatus: search.paymentStatus,
  paymentMethod: search.paymentMethod,
  shippingMethodId: search.shippingMethodId,
  discountId: search.discountId,
  minTotal: amountOf(search.minTotal),
  maxTotal: amountOf(search.maxTotal),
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

// What the filters offer: the shipping methods and the discounts, which not
// every role that sees the orders can read, and the highest total in cents
export const orderFiltersQueryOptions = (lang: string) =>
  queryOptions({
    queryKey: ['orders', 'filters', { lang }],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        shippingMethods: Array<{ id: number; name: string }>
        discounts: Array<{ id: number; code: string }>
        maxTotal: number
      }>('/orders/filters', { params: { lang } })
      return data
    },
    // Anew each time the panel opens, as the settings may have changed
    staleTime: 0,
  })

// How many of a customer's orders load at a time
const CUSTOMER_ORDERS_SIZE = 5

// The orders of one customer, the newest first
export const customerOrdersQueryOptions = (customerId: number) =>
  infiniteQueryOptions({
    queryKey: ['orders', 'customer', customerId],
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.get<OrdersPage>('/orders', {
        params: {
          customerId,
          ...ORDERS_DEFAULT_SORT,
          page: pageParam,
          limit: CUSTOMER_ORDERS_SIZE,
        },
      })
      return data
    },
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      pages.length * CUSTOMER_ORDERS_SIZE < last.total
        ? pages.length + 1
        : undefined,
  })

export const deleteOrder = async (orderId: number): Promise<void> => {
  await apiClient.delete(`/orders/${orderId}`)
}

// With the names in the language asked for
export const orderQueryOptions = (orderId: number, lang: string) =>
  queryOptions({
    queryKey: ['order', orderId, { lang }],
    queryFn: async () => {
      const { data } = await apiClient.get<{ order: OrderDetails }>(
        `/orders/${orderId}`,
        { params: { lang } },
      )
      return data.order
    },
  })

// Each change names the version of the order it was made from. The answers
// have the names in the default language, so the page loads the order again.
type Target = Pick<OrderDetails, 'id' | 'version'>

export const setOrderStatus = async (
  { id, version }: Target,
  status: OrderStatus,
): Promise<void> => {
  await apiClient.post(`/orders/${id}/status`, { version, status })
}

export const returnOrderItems = async (
  { id, version }: Target,
  items: Array<{ id: number; quantity: number }>,
): Promise<void> => {
  await apiClient.post(`/orders/${id}/returns`, { version, items })
}

// Takes all that is due, or gives back all that is owed
export const settleOrder = async (
  { id, version }: Target,
  action: 'pay' | 'refund',
): Promise<void> => {
  await apiClient.post(`/orders/${id}/payment`, { version, action })
}

export const editOrderNote = async (
  { id, version }: Target,
  note: string,
): Promise<void> => {
  await apiClient.patch(`/orders/${id}`, { version, note })
}
