import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { ApiError } from '@/lib/api-client'
import { customerQueryOptions } from '@/api/customers'
import { CustomerScreen } from '@/components/customers/customer-screen'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/customers/$customerId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_CUSTOMERS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: async ({ params: { customerId }, context: { queryClient } }) => {
    // Loaded anew, as the figures change with each order
    const customer = await queryClient
      .fetchQuery({ ...customerQueryOptions(Number(customerId)), staleTime: 0 })
      .catch((error: unknown) => {
        // Such as an old link to a deleted customer
        throw error instanceof ApiError && error.code === 'not_found'
          ? notFound()
          : error
      })
    return {
      crumbs: [
        {
          pathname: '/customers',
          labelKey: translationKey('nav.customers'),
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
