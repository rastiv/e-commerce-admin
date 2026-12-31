import { createFileRoute, redirect } from '@tanstack/react-router'
import { salesQueryOptions, tasksQueryOptions } from '@/api/dashboard'
import { DashboardScreen } from '@/components/dashboard/dashboard-screen'
import i18n from '@/lib/i18n'
import { PERMISSIONS } from '@/lib/roles'
import { toSalesPeriod } from '@/lib/sales-period'

export const Route = createFileRoute('/_protected/dashboard')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_DASHBOARD)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: ({ context: { queryClient }, location: { search } }) => {
    // Not awaited: the screen shows a spinner, and any error
    void queryClient.prefetchQuery(
      salesQueryOptions(toSalesPeriod(search), i18n.resolvedLanguage ?? 'en'),
    )
    void queryClient.prefetchQuery(tasksQueryOptions())
  },
  onLeave: ({ context }) => context.auth.endWelcome(),
  component: DashboardScreen,
})
