import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { translationKey } from '@/lib/i18n'
import { UnderConstruction } from '@/components/common/under-construction'

export const Route = createFileRoute('/_protected/languages/')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_LANGUAGES)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => {
    return {
      crumbs: [
        { pathname: '/languages', labelKey: translationKey('nav.languages') },
      ],
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <UnderConstruction titleKey="nav.languages" />
}
