import { Outlet, createRootRouteWithContext } from '@tanstack/react-router'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { Toaster } from '@/components/ui/sonner'
import { NotFound } from '@/components/not-found'
import type { QueryClient } from '@tanstack/react-query'
import type { AuthContextType } from '@/context/auth-context'

type MyRouterContext = {
  queryClient: QueryClient
  auth: AuthContextType
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  component: () => (
    <div className="bg-background">
      <Outlet />
      <Toaster position="bottom-center" visibleToasts={5} />
      {import.meta.env.DEV && (
        <>
          <ReactQueryDevtools buttonPosition="bottom-right" />
          <TanStackRouterDevtools position="bottom-left" />
        </>
      )}
    </div>
  ),
  notFoundComponent: NotFound,
})
