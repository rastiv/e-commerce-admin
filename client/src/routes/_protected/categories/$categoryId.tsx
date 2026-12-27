import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { categoriesQueryOptions, categoryQueryOptions } from '@/api/categories'
import { languagesQueryOptions } from '@/api/languages'
import { CategoryEditScreen } from '@/components/categories/category-screen'

export const Route = createFileRoute('/_protected/categories/$categoryId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.EDIT_CATEGORY)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // The form needs the category, the languages and the main categories
  loader: async ({ params: { categoryId }, context: { queryClient } }) => {
    await Promise.all([
      queryClient.ensureQueryData(categoryQueryOptions(Number(categoryId))),
      queryClient.ensureQueryData(languagesQueryOptions()),
      queryClient.ensureQueryData(
        categoriesQueryOptions(i18n.resolvedLanguage ?? 'en'),
      ),
    ])
    return {
      crumbs: [
        { pathname: '/categories', labelKey: translationKey('nav.categories') },
        {
          pathname: `/categories/${categoryId}`,
          // Not the category's name: the router keeps loader data, so a
          // name would stay in the language it was loaded in
          labelKey: translationKey('crumbs.editCategory'),
        },
      ],
    }
  },
  component: CategoryEditScreen,
})
