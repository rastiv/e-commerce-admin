import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { languagesQueryOptions } from '@/api/languages'
import { nextProductNumberQueryOptions } from '@/api/products'
import { ProductCreateScreen } from '@/components/products/product-screen'

export const Route = createFileRoute('/_protected/products/create')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.ADD_PRODUCT)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // Loaded anew each time, as each new product takes the next number
  gcTime: 0,
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.ensureQueryData(languagesQueryOptions()),
      queryClient.fetchQuery({
        ...nextProductNumberQueryOptions(),
        staleTime: 0,
      }),
    ])
    return {
      crumbs: [
        { pathname: '/products', labelKey: translationKey('nav.products') },
        {
          pathname: '/products/create',
          labelKey: translationKey('crumbs.createProduct'),
        },
      ],
    }
  },
  component: ProductCreateScreen,
})
