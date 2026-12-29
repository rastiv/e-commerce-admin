import { createFileRoute, redirect } from '@tanstack/react-router'
import { languagesQueryOptions } from '@/api/languages'
import { shippingMethodsQueryOptions } from '@/api/shipping-methods'
import { ShippingScreen } from '@/components/settings/shipping-screen'
import i18n, { translationKey } from '@/lib/i18n'
import { PERMISSIONS } from '@/lib/roles'

export const Route = createFileRoute('/_protected/settings/shipping')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_SETTINGS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // The form needs the languages
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.ensureQueryData(
        shippingMethodsQueryOptions(i18n.resolvedLanguage ?? 'en'),
      ),
      queryClient.ensureQueryData(languagesQueryOptions()),
    ])
    return {
      crumbs: [
        {
          pathname: '/settings/shipping',
          labelKey: translationKey('nav.shipping'),
        },
      ],
    }
  },
  component: ShippingScreen,
})
