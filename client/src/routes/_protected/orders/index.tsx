import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { ordersQueryOptions } from '@/api/orders'
import { OrdersScreen } from '@/components/orders/orders-screen'

export const Route = createFileRoute('/_protected/orders/')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_ORDERS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: ({ context: { queryClient }, location: { search } }) => {
    // Not awaited: the screen shows a spinner, and any error
    void queryClient.prefetchQuery(ordersQueryOptions(search))
    return {
      crumbs: [{ pathname: '/orders', labelKey: translationKey('nav.orders') }],
    }
  },
  component: OrdersScreen,
})
