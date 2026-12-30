import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { ApiError } from '@/lib/api-client'
import { orderQueryOptions } from '@/api/orders'
import { OrderScreen } from '@/components/orders/order-screen'

export const Route = createFileRoute('/_protected/orders/$orderId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_ORDERS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: async ({ params: { orderId }, context: { queryClient } }) => {
    // Loaded anew, as others work on the orders too
    await queryClient
      .fetchQuery({
        ...orderQueryOptions(Number(orderId), i18n.resolvedLanguage ?? 'en'),
        staleTime: 0,
      })
      .catch((error: unknown) => {
        // Such as an old link to a deleted order
        throw error instanceof ApiError && error.code === 'not_found'
          ? notFound()
          : error
      })
    return {
      crumbs: [
        { pathname: '/orders', labelKey: translationKey('nav.orders') },
        { pathname: `/orders/${orderId}`, label: `#${orderId}` },
      ],
    }
  },
  component: OrderScreen,
})
