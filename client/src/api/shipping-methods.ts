import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type {
  ShippingMethod,
  ShippingMethodBody,
} from '@/types/shipping-method'

// Every method in its order: the API keeps the list short
export const shippingMethodsQueryOptions = (lang: string) =>
  queryOptions({
    queryKey: ['shipping-methods', { lang }],
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Array<ShippingMethod> }>(
        '/shipping-methods',
        { params: { lang } },
      )
      return data.data
    },
  })

export const createShippingMethod = async (
  body: ShippingMethodBody,
): Promise<void> => {
  await apiClient.post('/shipping-methods', body)
}

// Only the sent keys change
export const editShippingMethod = async ({
  id,
  ...changes
}: Partial<ShippingMethodBody> & {
  id: number
  isActive?: boolean
}): Promise<void> => {
  await apiClient.patch(`/shipping-methods/${id}`, changes)
}

// Every method's id in the new order
export const reorderShippingMethods = async (
  ids: Array<number>,
): Promise<void> => {
  await apiClient.put('/shipping-methods/order', { ids })
}

export const deleteShippingMethod = async (id: number): Promise<void> => {
  await apiClient.delete(`/shipping-methods/${id}`)
}
