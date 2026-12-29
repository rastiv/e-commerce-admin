import { ErrorBoundary } from 'react-error-boundary'
import {
  Navigate,
  Outlet,
  createFileRoute,
  redirect,
} from '@tanstack/react-router'
import { FallbackComponent } from '@/components/fallback-component'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/sidebar/app-sidebar'
import { AppHeader } from '@/components/app-header'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { NotFound } from '@/components/not-found'
import { currencyQueryOptions } from '@/api/settings'
import { translationKey } from '@/lib/i18n'
import { useAuth } from '@/context/auth-context'

export const Route = createFileRoute('/_protected')({
  beforeLoad: ({ context }) => {
    const { auth } = context
    if (!auth.currentUser) {
      throw redirect({ to: '/' })
    }
  },
  loader: async ({ context: { queryClient } }) => {
    // For the prices on every page. It never throws: without a currency they
    // show as plain amounts (use-money.ts).
    await queryClient.prefetchQuery(currencyQueryOptions())
    return {
      // Home is the dashboard: / is the landing page with the role buttons
      crumbs: [
        { pathname: '/dashboard', labelKey: translationKey('nav.home') },
      ],
    }
  },
  component: ProtectedLayout,
  notFoundComponent: NotFound,
})

function ProtectedLayout() {
  const { currentUser } = useAuth()
  // The session ended while a page was open (see lib/api-client.ts)
  if (!currentUser) return <Navigate to="/" />

  return (
    <SidebarProvider>
      <AppSidebar />
      {/* min-w-0 keeps a wide table scrolling inside its box, instead of
          widening the page */}
      <SidebarInset className="min-w-0">
        <AppHeader />

        <Breadcrumbs className="bg-background sticky z-10 top-15 h-10 flex shrink-0 items-center px-3 md:hidden" />

        <ErrorBoundary FallbackComponent={FallbackComponent}>
          <div className="p-4">
            <Outlet />
          </div>
        </ErrorBoundary>
      </SidebarInset>
    </SidebarProvider>
  )
}
