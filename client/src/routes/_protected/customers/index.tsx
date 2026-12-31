import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { customersQueryOptions } from '@/api/customers'
import { CustomersScreen } from '@/components/customers/customers-screen'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/customers/')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_CUSTOMERS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: ({ context: { queryClient }, location: { search } }) => {
    // Not awaited: the screen shows a spinner, and any error
    void queryClient.prefetchQuery(customersQueryOptions(search))
    return {
      crumbs: [
        { pathname: '/customers', labelKey: translationKey('nav.customers') },
      ],
    }
  },
  component: CustomersScreen,
})
