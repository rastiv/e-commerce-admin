import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import i18n, { translationKey } from '@/lib/i18n'
import { categoryQueryOptions } from '@/api/categories'
import { languagesQueryOptions } from '@/api/languages'
import { CategoryCreateScreen } from '@/components/categories/category-screen'

export const Route = createFileRoute('/_protected/categories/create')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.ADD_CATEGORY)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // The form needs the languages, and the parent that "Add subcategory"
  // chose, as ?parentId=3, for its name. A parent that is gone is left out.
  loader: async ({ context: { queryClient }, location: { search } }) => {
    const parentId = Number((search as { parentId?: unknown }).parentId)
    await Promise.all([
      queryClient.ensureQueryData(languagesQueryOptions()),
      Number.isInteger(parentId) && parentId > 0
        ? queryClient
            .ensureQueryData(
              categoryQueryOptions(parentId, i18n.resolvedLanguage ?? 'en'),
            )
            .catch(() => undefined)
        : undefined,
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
