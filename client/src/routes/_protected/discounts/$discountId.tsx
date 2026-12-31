import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { discountQueryOptions } from '@/api/discounts'
import { DiscountScreen } from '@/components/discounts/discount-screen'

export const Route = createFileRoute('/_protected/discounts/$discountId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.EDIT_DISCOUNT)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // Always loaded anew, as orders change how often it is used
  gcTime: 0,
  loader: async ({ params: { discountId }, context: { queryClient } }) => {
    const discount = await queryClient.fetchQuery({
      ...discountQueryOptions(Number(discountId)),
      staleTime: 0,
    })
    return {
      crumbs: [
        { pathname: '/discounts', labelKey: translationKey('nav.discounts') },
        { pathname: `/discounts/${discountId}`, label: discount.code },
      ],
    }
  },
  component: DiscountScreen,
})
