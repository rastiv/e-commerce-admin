import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { productsQueryOptions } from '@/api/products'
import { ProductsScreen } from '@/components/products/products-screen'

export const Route = createFileRoute('/_protected/products/')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_PRODUCTS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: ({ context: { queryClient }, location: { search } }) => {
    // Not awaited: the screen shows a spinner, and any error
    void queryClient.prefetchQuery(
      productsQueryOptions(search, i18n.resolvedLanguage ?? 'en'),
    )
    return {
      crumbs: [
        { pathname: '/products', labelKey: translationKey('nav.products') },
      ],
    }
  },
  component: ProductsScreen,
})
