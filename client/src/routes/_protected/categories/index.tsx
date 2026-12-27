import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { categoryLevelQueryOptions } from '@/api/categories'
import { CategoriesScreen } from '@/components/categories/categories-screen'

export const Route = createFileRoute('/_protected/categories/')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_CATEGORIES)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: async ({ context: { queryClient } }) => {
    // The first main categories, in the interface language, as the screen
    // asks for them
    await queryClient.ensureInfiniteQueryData(
      categoryLevelQueryOptions(i18n.resolvedLanguage ?? 'en', null),
    )
    return {
      crumbs: [
        { pathname: '/categories', labelKey: translationKey('nav.categories') },
      ],
    }
  },
  component: CategoriesScreen,
})
