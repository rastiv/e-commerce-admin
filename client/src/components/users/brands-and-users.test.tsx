import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  RouterProvider,
  createMemoryHistory,
  createRouter,
} from '@tanstack/react-router'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import { ApiError } from '@/lib/api-client'
import { routeTree } from '@/routeTree.gen'
import type * as ApiClient from '@/lib/api-client'

// Through the real routes, as the page in the address and the fresh values of
// a form depend on them

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}))
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClient>()),
  apiClient: api,
}))
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
  Toaster: () => null,
}))
const auth = vi.hoisted(() => ({
  currentUser: { id: 1, firstName: 'Ann', lastName: 'Smith', permissions: [] },
  hasPermission: () => true,
  endWelcome: () => undefined,
}))
vi.mock('@/context/auth-context', () => ({ useAuth: () => auth }))

// The first test loads the pages, which takes a while when all tests run
vi.setConfig({ testTimeout: 20_000 })
configure({ asyncUtilTimeout: 10_000 })
// The router scrolls to the top, which jsdom cannot
vi.stubGlobal('scrollTo', vi.fn())

const TIME = '2026-12-01T08:00:00.000Z'
const brandOf = (id: number, name: string) => ({
  id,
  name,
  url: null,
  description: null,
  createdAt: TIME,
  updatedAt: TIME,
})
const userOf = (id: number, firstName: string) => ({
  id,
  firstName,
  lastName: 'Miller',
  email: `${firstName.toLowerCase()}@example.com`,
  address: null,
  phone: null,
  avatar: null,
  role: 'manager',
  permissions: [],
  isDefault: false,
  isActive: true,
  createdAt: TIME,
  updatedAt: TIME,
})

// What was added, and one item on the second page
let added: Array<ReturnType<typeof brandOf>>
let names: Record<string, string>
let listError: ApiError | null

beforeEach(async () => {
  vi.clearAllMocks()
  window.localStorage.clear()
  names = { brand: 'Trailforge', user: 'Nora' }
  listError = null
  added = []
  api.post.mockImplementation((_path: string, body: { name: string }) => {
    added = [brandOf(12, body.name)]
    return Promise.resolve({ data: { brand: added[0] } })
  })
  api.delete.mockResolvedValue({})
  api.get.mockImplementation((path: string) => {
    const item = {
      '/brands': () => ({
        data: [brandOf(11, names.brand), ...added],
        total: 11,
      }),
      '/brands/12': () => ({ brand: added[0] }),
      '/brands/11': () => ({ brand: brandOf(11, names.brand) }),
      '/users': () => ({ data: [userOf(11, names.user)], total: 11 }),
      '/users/11': () => ({ user: userOf(11, names.user) }),
      '/settings/currency': () => ({ currency: 'EUR' }),
    }[path]
    if (listError && (path === '/brands' || path === '/users')) {
      return Promise.reject(listError)
    }
    return item
      ? Promise.resolve({ data: item() })
      : Promise.reject(new Error(`No answer for ${path}`))
  })
  await i18n.changeLanguage('en')
})

const open = (address: string) => {
  const queryClient = new QueryClient({
    // As in main.tsx, where a fresh answer is not asked for again
    defaultOptions: { queries: { retry: false, staleTime: 10_000 } },
  })
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [address] }),
    context: { queryClient, auth: auth as never },
    defaultStaleTime: 5 * 60 * 1000,
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  )
  return router
}

// Longer than the search waits after the last key
const waitForSearch = () => new Promise((resolve) => setTimeout(resolve, 700))

const listCalls = (path: string) =>
  api.get.mock.calls
    .filter(([called]) => called === path)
    .map(([, options]) => options.params)

describe.each([
  { list: '/brands', item: 'Trailforge' },
  { list: '/users', item: 'Nora Miller' },
])('the list $list', ({ list, item }) => {
  it('stays on the page in the address', async () => {
    const router = open(`${list}?_page=2`)
    await screen.findByRole('link', { name: item })
    await waitForSearch()
    expect(router.state.location.search).toEqual({ _page: 2 })
    expect(listCalls(list)).toEqual([expect.objectContaining({ page: 2 })])
  })

  it('searches from the first page', async () => {
    const router = open(`${list}?_page=2`)
    await screen.findByRole('link', { name: item })
    fireEvent.change(screen.getByLabelText(/^Name or/), {
      target: { value: 'no' },
    })
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ _page: 1, q: 'no' }),
    )
  })

  it('goes a page back when the last item of a page is deleted', async () => {
    const router = open(`${list}?_page=2`)
    const row = (await screen.findByRole('link', { name: item })).closest('tr')
    fireEvent.click(
      within(row as HTMLElement).getByRole('button', { name: 'Open menu' }),
    )
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Delete',
      }),
    )
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ _page: 1 }),
    )
    expect(api.delete).toHaveBeenCalledWith(`${list}/11`)
  })

  it('says once that it could not load', async () => {
    listError = new ApiError('internal_error', 500)
    const router = open(list)
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    // The page renders again
    await router.navigate({ to: list, search: { _page: 1 } as never })
    await waitForSearch()
    const errors = vi.mocked(toast.error).mock.calls.length
    // One for each list that was asked for
    expect(errors).toBe(2)
  })
})

describe('a new brand', () => {
  it('is in the list at once, also when the list was just open', async () => {
    const router = open('/brands')
    await screen.findByRole('link', { name: 'Trailforge' })
    await router.navigate({ to: '/brands/create' })
    fireEvent.change(await screen.findByLabelText('Brand name'), {
      target: { value: 'Northwind Run' },
    })
    fireEvent.submit(document.querySelector('form') as HTMLFormElement)
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/brands/12'),
    )
    await router.navigate({ to: '/brands' })
    expect(
      await screen.findByRole('link', { name: 'Northwind Run' }),
    ).toBeTruthy()
  })
})

describe('the user filters', () => {
  it('keeps the role in the address, from the first page', async () => {
    const router = open('/users?_page=2')
    await screen.findByRole('link', { name: 'Nora Miller' })
    fireEvent.click(screen.getByRole('combobox', { name: 'Role' }))
    const option = await screen.findByRole('option', { name: 'Accountant' })
    fireEvent.pointerDown(option)
    fireEvent.click(option)
    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        _page: 1,
        role: 'accountant',
      }),
    )
  })
})

describe.each([
  { list: '/brands', field: 'Brand name', key: 'brand' },
  { list: '/users', field: 'First name', key: 'user' },
])('the form of $list', ({ list, field, key }) => {
  it('opens with what is saved now, not with what it had before', async () => {
    const router = open(`${list}/11`)
    const input = await screen.findByLabelText<HTMLInputElement>(field)
    expect(input.value).toBe(names[key])

    await router.navigate({ to: list })
    await screen.findByRole('table')
    // Someone else changes it
    names[key] = 'Changed'
    await router.navigate({ to: `${list}/11` as never })
    expect((await screen.findByLabelText<HTMLInputElement>(field)).value).toBe(
      'Changed',
    )
  })

  it('keeps the bar above the screen out of reach until a change', async () => {
    open(`${list}/11`)
    const input = await screen.findByLabelText(field)
    const bar = document.querySelector('.fixed.h-15') as HTMLElement
    expect(bar.hasAttribute('inert')).toBe(true)
    fireEvent.change(input, { target: { value: 'Something else' } })
    await waitFor(() => expect(bar.hasAttribute('inert')).toBe(false))
  })
})
