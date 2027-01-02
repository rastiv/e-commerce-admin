import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  RouterProvider,
  createMemoryHistory,
  createRouter,
} from '@tanstack/react-router'
import { routeTree } from '@/routeTree.gen'
import { getCurrentUser, logout } from '@/api/auth'
import i18n from '@/lib/i18n'
import { AuthProvider, useAuth } from './auth-context'

const { admin } = vi.hoisted(() => ({
  admin: {
    id: 1,
    firstName: 'Elena',
    lastName: 'Petrova',
    email: 'admin@example.com',
    address: '',
    phone: '',
    role: 'administrator',
    permissions: ['view_dashboard'],
    avatar: '',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    isDefault: true,
    isActive: true,
  },
}))

// No session at first, and the role button signs in as the administrator
vi.mock('@/api/auth', () => ({
  getCurrentUser: vi.fn(() => Promise.resolve(null)),
  signInAsRole: vi.fn(() => Promise.resolve(admin)),
  logout: vi.fn(() => Promise.resolve()),
}))

// The protected layout loads the currency. The dashboard waits for its
// numbers.
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  apiClient: {
    get: (path: string) =>
      path.startsWith('/dashboard')
        ? new Promise(() => {})
        : Promise.resolve({ data: { currency: 'EUR' } }),
  },
}))

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  vi.mocked(getCurrentUser).mockResolvedValue(null)
})

// The app opens with the administrator's session
const startSignedIn = () => {
  vi.mocked(getCurrentUser).mockResolvedValue(admin)
}

// The first page loads the route modules, which can take longer than the
// default second while the other test files run beside this one
const FIRST_PAGE = { timeout: 5000 }

// The whole app with its real routes, as in main.tsx
const renderApp = (path = '/') => {
  const queryClient = new QueryClient()
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient, auth: undefined! },
  })
  const App = () => {
    const auth = useAuth()
    return <RouterProvider router={router} context={{ auth }} />
  }
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>,
  )
  return router
}

describe('AuthProvider', () => {
  // The protected layout reads the user from the router's context. If the
  // context still had no user when the landing page navigates, the layout
  // would send the visitor back to the landing page.
  it('opens the dashboard when a role button signs in', async () => {
    const router = renderApp()

    fireEvent.click(
      await screen.findByRole(
        'button',
        { name: 'Sign in as administrator' },
        FIRST_PAGE,
      ),
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/dashboard')
    })
  })

  it('shows the landing page in English, and leaves the panel in its language', async () => {
    await i18n.changeLanguage('bg')
    const router = renderApp()

    const button = await screen.findByRole(
      'button',
      { name: 'Sign in as administrator' },
      FIRST_PAGE,
    )
    expect(screen.queryByRole('button', { name: /language|език/i })).toBeNull()
    expect(document.body.textContent).not.toMatch(/[а-я]/i)
    expect(
      screen.getByRole('img', { name: /^The dashboard/ }).getAttribute('src'),
    ).toContain('dashboard-light')
    const target = screen
      .getByRole('link', { name: 'Try the demo' })
      .getAttribute('href')
    expect(document.querySelector(target!)?.textContent).toBe('Choose a role')

    fireEvent.click(button)
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/dashboard')
    })
    // By title, as a search by role is slow in a whole page
    await screen.findByTitle('Смяна на езика', {}, { timeout: 10000 })
    expect(i18n.resolvedLanguage).toBe('bg')
  }, 15000)

  it('greets the visitor only until they leave the dashboard', async () => {
    const router = renderApp()
    fireEvent.click(
      await screen.findByRole(
        'button',
        { name: 'Sign in as administrator' },
        FIRST_PAGE,
      ),
    )
    // By text, as a search by role is slow in a whole page
    await screen.findByText(/^Welcome back/, {}, { timeout: 10000 })

    // Another period is not another visit
    await act(() =>
      router.navigate({ to: '/dashboard', search: { period: '7d' } as never }),
    )
    expect(screen.getByText(/^Welcome back/)).toBeTruthy()

    await act(() => router.navigate({ to: '/unauthorized' }))
    await act(() => router.navigate({ to: '/dashboard' }))
    await screen.findByRole('group', { name: 'Period' }, FIRST_PAGE)
    expect(screen.queryByText(/Welcome back/)).toBeNull()
  }, 15000)

  it('does not greet after a reload', async () => {
    startSignedIn()
    renderApp('/dashboard')
    await screen.findByRole('group', { name: 'Period' }, FIRST_PAGE)
    expect(screen.queryByText(/Welcome back/)).toBeNull()
  })

  it('sends a signed-in visitor from the landing page to the dashboard', async () => {
    startSignedIn()
    const router = renderApp('/')

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/dashboard')
    }, FIRST_PAGE)
    expect(screen.queryByRole('button', { name: /sign in as/i })).toBeNull()
  })

  // The landing page sends signed-in visitors to the dashboard, so it must
  // see the user gone, or the visitor would bounce through the dashboard
  it('returns to the landing page on Change role', async () => {
    startSignedIn()
    const router = renderApp('/dashboard')

    const menu = await screen.findByRole(
      'button',
      { name: /Elena Petrova/ },
      FIRST_PAGE,
    )
    fireEvent.click(menu)
    // The profile item is a real link, so it opens in a new tab too
    expect(
      (
        await screen.findByRole('menuitem', { name: 'Your profile' })
      ).getAttribute('href'),
    ).toBe('/profile')
    // Every page the router opens from here on
    const opened: Array<string> = []
    router.subscribe('onResolved', ({ toLocation }) => {
      opened.push(toLocation.pathname)
    })
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Change role' }),
    )

    expect(
      await screen.findByRole('button', { name: 'Sign in as administrator' }),
    ).toBeTruthy()
    expect(router.state.location.pathname).toBe('/')
    // Straight there, not through a redirect back to the dashboard
    expect(opened).toEqual(['/'])
  })

  it('ends the session and returns to the landing page on the logo', async () => {
    startSignedIn()
    const router = renderApp('/dashboard')
    await screen.findByRole('button', { name: /Elena Petrova/ }, FIRST_PAGE)

    fireEvent.click(screen.getAllByRole('link', { name: 'shopdesk' })[0])
    expect(
      await screen.findByRole('button', { name: 'Sign in as administrator' }),
    ).toBeTruthy()
    expect(logout).toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/')
  })
})
