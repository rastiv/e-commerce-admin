import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { discountsQueryOptions } from '@/api/discounts'
import { DiscountsScreen } from '@/components/discounts/discounts-screen'

export const Route = createFileRoute('/_protected/discounts/')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_DISCOUNTS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: ({ context: { queryClient }, location: { search } }) => {
    // Not awaited: the screen shows a spinner, and any error
    void queryClient.prefetchQuery(discountsQueryOptions(search))
    return {
      crumbs: [
        { pathname: '/discounts', labelKey: translationKey('nav.discounts') },
      ],
    }
  },
  component: DiscountsScreen,
})
