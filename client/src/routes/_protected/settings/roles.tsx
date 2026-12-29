import { createFileRoute, redirect } from '@tanstack/react-router'
import { RolesScreen } from '@/components/settings/roles-screen'
import { translationKey } from '@/lib/i18n'
import { PERMISSIONS } from '@/lib/roles'

export const Route = createFileRoute('/_protected/settings/roles')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_SETTINGS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => ({
    crumbs: [
      { pathname: '/settings/roles', labelKey: translationKey('nav.roles') },
    ],
  }),
  component: RolesScreen,
})
