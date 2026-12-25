import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { UnderConstruction } from '@/components/common/under-construction'

export const Route = createFileRoute('/_protected/categories/')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_CATEGORIES)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => {
    return {
      crumbs: [
        { pathname: '/categories', labelKey: translationKey('nav.categories') },
      ],
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <UnderConstruction titleKey="nav.categories" />
}
