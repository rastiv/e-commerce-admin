import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { DiscountEditor } from '@/components/discounts/discount-editor'

export const Route = createFileRoute('/_protected/discounts/create')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.ADD_DISCOUNT)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => ({
    crumbs: [
      { pathname: '/discounts', labelKey: translationKey('nav.discounts') },
      {
        pathname: '/discounts/create',
        labelKey: translationKey('crumbs.createDiscount'),
      },
    ],
  }),
  component: () => <DiscountEditor />,
})
