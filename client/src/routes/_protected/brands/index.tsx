import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { brandsQueryOptions } from '@/api/brands'
import { BrandsScreen } from '@/components/brands/brands-screen'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/brands/')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_BRANDS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: ({ context: { queryClient }, location: { search } }) => {
    // Not awaited: the screen shows a spinner, and any error
    void queryClient.prefetchQuery(brandsQueryOptions(search))
    return {
      crumbs: [{ pathname: '/brands', labelKey: translationKey('nav.brands') }],
    }
  },
  component: BrandsScreen,
})
