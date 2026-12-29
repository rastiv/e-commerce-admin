import { createFileRoute, redirect } from '@tanstack/react-router'
import { settingsQueryOptions } from '@/api/settings'
import { TaxesScreen } from '@/components/settings/taxes-screen'
import { translationKey } from '@/lib/i18n'
import { PERMISSIONS } from '@/lib/roles'

export const Route = createFileRoute('/_protected/settings/taxes')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_SETTINGS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: async ({ context: { queryClient } }) => {
    await queryClient.ensureQueryData(settingsQueryOptions())
    return {
      crumbs: [
        { pathname: '/settings/taxes', labelKey: translationKey('nav.taxes') },
      ],
    }
  },
  component: TaxesScreen,
})
