import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { customerQueryOptions } from '@/api/customers'
import { CustomerScreen } from '@/components/customers/customer-screen'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/customers/$customerId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.EDIT_CUSTOMER)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: async ({ params, context: { queryClient } }) => {
    const { customerId } = params
    if (!customerId) {
      throw redirect({ to: '/customers' })
    }
    const customer = await queryClient.ensureQueryData(
      customerQueryOptions(Number(customerId)),
    )
    const tableState = JSON.parse(
      window.localStorage.getItem('tableState') ?? '{}',
    )
    return {
      crumbs: [
        {
          pathname: '/customers',
          labelKey: translationKey('nav.customers'),
          ...(tableState?.pathname === '/customers' && tableState.search
            ? { search: tableState.search }
            : {}),
        },
        {
          pathname: `/customers/${customerId}`,
          label: `${customer.firstName} ${customer.lastName}`,
        },
      ],
    }
  },
  component: CustomerScreen,
})
