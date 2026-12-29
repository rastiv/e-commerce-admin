import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { languagesQueryOptions } from '@/api/languages'
import { LanguagesScreen } from '@/components/languages/languages-screen'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/settings/languages')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_LANGUAGES)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  // The screen waits for the list, which is short
  loader: async ({ context: { queryClient } }) => {
    await queryClient.ensureQueryData(languagesQueryOptions())
    return {
      crumbs: [
        {
          pathname: '/settings/languages',
          labelKey: translationKey('nav.languages'),
        },
      ],
    }
  },
  component: LanguagesScreen,
})
