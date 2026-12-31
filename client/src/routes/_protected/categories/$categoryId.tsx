import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { categoryQueryOptions } from '@/api/categories'
import { languagesQueryOptions } from '@/api/languages'
import { CategoryEditScreen } from '@/components/categories/category-screen'

export const Route = createFileRoute('/_protected/categories/$categoryId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.EDIT_CATEGORY)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // The form needs the category and the languages. The category is always
  // loaded anew: the form keeps the values it opens with, and saving sends
  // them all.
  gcTime: 0,
  loader: async ({ params: { categoryId }, context: { queryClient } }) => {
    await Promise.all([
      queryClient.fetchQuery({
        ...categoryQueryOptions(
          Number(categoryId),
          i18n.resolvedLanguage ?? 'en',
        ),
        staleTime: 0,
      }),
      queryClient.ensureQueryData(languagesQueryOptions()),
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
