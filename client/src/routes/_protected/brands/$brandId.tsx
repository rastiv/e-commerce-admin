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
  loader: async ({ params, context: { queryClient } }) => {
    const { brandId } = params
    if (!brandId) {
      throw redirect({ to: '/brands' })
    }
    const brand = await queryClient.ensureQueryData(
      brandQueryOptions(Number(brandId)),
    )
    const tableState = JSON.parse(
      window.localStorage.getItem('tableState') ?? '{}',
    )
    return {
      crumbs: [
        {
          pathname: '/brands',
          labelKey: translationKey('nav.brands'),
          ...(tableState?.pathname === '/brands' && tableState.search
            ? { search: tableState.search }
            : {}),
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
