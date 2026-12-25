import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { userQueryOptions } from '@/api/users'
import { UserScreen } from '@/components/users/user-screen'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/users/$userId')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.EDIT_USER)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: async ({ params, context: { queryClient } }) => {
    const { userId } = params
    if (!userId) {
      throw redirect({ to: '/users' })
    }
    const user = await queryClient.ensureQueryData(
      userQueryOptions(Number(userId)),
    )
    const tableState = JSON.parse(
      window.localStorage.getItem('tableState') ?? '{}',
    )
    return {
      crumbs: [
        {
          pathname: '/users',
          labelKey: translationKey('nav.users'),
          ...(tableState?.pathname === '/users' && tableState.search
            ? { search: tableState.search }
            : {}),
        },
        {
          pathname: `/users/${userId}`,
          label: `${user.firstName} ${user.lastName}`,
        },
      ],
    }
  },
  component: UserScreen,
})
