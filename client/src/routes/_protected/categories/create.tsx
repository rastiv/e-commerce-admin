import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { categoriesQueryOptions } from '@/api/categories'
import { languagesQueryOptions } from '@/api/languages'
import { CategoryCreateScreen } from '@/components/categories/category-screen'

export const Route = createFileRoute('/_protected/categories/create')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.ADD_CATEGORY)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // The form needs the languages and the main categories
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.ensureQueryData(languagesQueryOptions()),
      queryClient.ensureQueryData(
        categoriesQueryOptions(i18n.resolvedLanguage ?? 'en'),
      ),
    ])
    return {
      crumbs: [
        { pathname: '/categories', labelKey: translationKey('nav.categories') },
        {
          pathname: '/categories/create',
          labelKey: translationKey('crumbs.createCategory'),
        },
      ],
    }
  },
  component: CategoryCreateScreen,
})
