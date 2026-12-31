import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { paymentsQueryOptions } from '@/api/payments'
import { PaymentsScreen } from '@/components/payments/payments-screen'

export const Route = createFileRoute('/_protected/payments/')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_PAYMENTS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: ({ context: { queryClient }, location: { search } }) => {
    // Not awaited: the screen shows a spinner, and any error
    void queryClient.prefetchQuery(paymentsQueryOptions(search))
    return {
      crumbs: [
        {
          pathname: '/payments',
          labelKey: translationKey('nav.orderPayments'),
        },
      ],
    }
  },
  component: PaymentsScreen,
})
