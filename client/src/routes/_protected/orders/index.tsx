import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { UnderConstruction } from '@/components/common/under-construction'

export const Route = createFileRoute('/_protected/orders/')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_ORDERS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => {
    return {
      crumbs: [{ pathname: '/orders', labelKey: translationKey('nav.orders') }],
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <UnderConstruction titleKey="nav.orders" />
}
