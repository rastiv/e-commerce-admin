import { createFileRoute, redirect } from '@tanstack/react-router'
import { settingsQueryOptions } from '@/api/settings'
import { PaymentsScreen } from '@/components/settings/payments-screen'
import { translationKey } from '@/lib/i18n'
import { PERMISSIONS } from '@/lib/roles'

export const Route = createFileRoute('/_protected/settings/payments')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_SETTINGS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: async ({ context: { queryClient } }) => {
    await queryClient.ensureQueryData(settingsQueryOptions())
    return {
      crumbs: [
        {
          pathname: '/settings/payments',
          labelKey: translationKey('nav.payments'),
        },
      ],
    }
  },
  component: PaymentsScreen,
})
