import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { UnderConstruction } from '@/components/common/under-construction'

export const Route = createFileRoute('/_protected/discounts/')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_DISCOUNTS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => {
    return {
      crumbs: [
        { pathname: '/discounts', labelKey: translationKey('nav.discounts') },
      ],
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <UnderConstruction titleKey="nav.discounts" />
}
