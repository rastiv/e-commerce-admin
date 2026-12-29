import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { brandOptionQueryOptions } from '@/api/brands'
import { categoryOptionQueryOptions } from '@/api/categories'
import { languagesQueryOptions } from '@/api/languages'
import { productQueryOptions } from '@/api/products'
import { ProductEditScreen } from '@/components/products/product-screen'

export const Route = createFileRoute('/_protected/products/$productId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.EDIT_PRODUCT)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // Always loaded anew, as saving sends the stock of every variant, and an
  // old one would overwrite what has changed since
  gcTime: 0,
  loader: async ({ params: { productId }, context: { queryClient } }) => {
    const lang = i18n.resolvedLanguage ?? 'en'
    const [product] = await Promise.all([
      queryClient.fetchQuery({
        ...productQueryOptions(Number(productId), lang),
        staleTime: 0,
      }),
      queryClient.ensureQueryData(languagesQueryOptions()),
    ])
    // The names in the two fields that keep only an id, which came with
    // the product
    queryClient.setQueryData(
      brandOptionQueryOptions(product.brand.id).queryKey,
      {
        id: product.brand.id,
        label: product.brand.name,
      },
    )
    queryClient.setQueryData(
      categoryOptionQueryOptions(lang, product.category.id).queryKey,
      { id: product.category.id, label: product.category.name },
    )
    return {
      crumbs: [
        { pathname: '/products', labelKey: translationKey('nav.products') },
        {
          pathname: `/products/${productId}`,
          // Not the product's name: the router keeps loader data, so a
          // name would stay in the language it was loaded in
          labelKey: translationKey('crumbs.editProduct'),
        },
      ],
    }
  },
  component: ProductEditScreen,
})
