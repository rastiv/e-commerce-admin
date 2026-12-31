import { createFileRoute, redirect } from '@tanstack/react-router'
import { usersQueryOptions } from '@/api/users'
import { PERMISSIONS } from '@/lib/roles'
import { UsersScreen } from '@/components/users/users-screen'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/users/')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_USERS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: ({ context: { queryClient }, location: { search } }) => {
    // Not awaited: the screen shows a spinner, and any error
    void queryClient.prefetchQuery(usersQueryOptions(search))
    return {
      crumbs: [{ pathname: '/users', labelKey: translationKey('nav.users') }],
    }
  },
  component: UsersScreen,
})
