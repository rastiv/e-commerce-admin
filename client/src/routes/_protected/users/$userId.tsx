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
  // Always loaded anew: the form keeps the values it opens with, and saving
  // sends them all
  gcTime: 0,
  loader: async ({ params, context: { queryClient } }) => {
    const { userId } = params
    if (!userId) {
      throw redirect({ to: '/users' })
    }
    const user = await queryClient.fetchQuery({
      ...userQueryOptions(Number(userId)),
      staleTime: 0,
    })
    return {
      crumbs: [
        {
          pathname: '/users',
          labelKey: translationKey('nav.users'),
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
