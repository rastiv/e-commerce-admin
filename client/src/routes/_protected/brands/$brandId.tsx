import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { brandQueryOptions } from '@/api/brands'
import { BrandScreen } from '@/components/brands/brand-screen'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/brands/$brandId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.EDIT_BRAND)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // Always loaded anew: the form keeps the values it opens with, and saving
  // sends them all
  gcTime: 0,
  loader: async ({ params, context: { queryClient } }) => {
    const { brandId } = params
    if (!brandId) {
      throw redirect({ to: '/brands' })
    }
    const brand = await queryClient.fetchQuery({
      ...brandQueryOptions(Number(brandId)),
      staleTime: 0,
    })
    return {
      crumbs: [
        {
          pathname: '/brands',
          labelKey: translationKey('nav.brands'),
        },
        {
          pathname: `/brands/${brandId}`,
          label: brand.name,
        },
      ],
    }
  },
  component: BrandScreen,
})
