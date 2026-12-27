import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { categoriesQueryOptions } from '@/api/categories'
import { CategoriesScreen } from '@/components/categories/categories-screen'

export const Route = createFileRoute('/_protected/categories/')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_CATEGORIES)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: async ({ context: { queryClient } }) => {
    // In the interface language, as the screen asks for it
    await queryClient.ensureQueryData(
      categoriesQueryOptions(i18n.resolvedLanguage ?? 'en'),
    )
    return {
      crumbs: [
        { pathname: '/categories', labelKey: translationKey('nav.categories') },
      ],
    }
  },
  component: CategoriesScreen,
})
