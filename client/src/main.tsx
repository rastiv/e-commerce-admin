import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// Import the generated route tree
import { routeTree } from './routeTree.gen'

import { AuthProvider, useAuth } from './context/auth-context'
import { ThemeProvider } from './context/theme-context'
// Sets up the translations before the first render
import './lib/i18n'
import './styles.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 10,
    },
  },
})

// Create a new router instance
const router = createRouter({
  routeTree,
  context: { queryClient, auth: undefined! },
  defaultPreload: 'intent',
  scrollRestoration: true,
  defaultStructuralSharing: true,
  defaultStaleTime: 1000 * 60 * 5, // 5 minutes
})

router.subscribe('onBeforeLoad', ({ toLocation: { pathname, search } }) => {
  if (/^\/[a-zA-Z][a-zA-Z0-9_-]*\/(\d+|create)$/.test(pathname)) {
    return null
  }
  const tableState = {
    pathname,
    search,
    timestamp: Date.now(),
  }
  try {
    window.localStorage.setItem('tableState', JSON.stringify(tableState))
  } catch (error) {
    console.warn('Failed to save table state:', error)
  }
})

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Render the app
const App = () => {
  const auth = useAuth()
  return <RouterProvider router={router} context={{ auth }} />
}

// Render the app
const rootElement = document.getElementById('app')
if (rootElement && !rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(
    <StrictMode>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          {/* Inside the query client, so signing in or out can clear it */}
          <AuthProvider>
            <App />
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </StrictMode>,
  )
}
