import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/lib/i18n'
import { ApiError } from '@/lib/api-client'
import { ROLES, hasPermission } from '@/lib/roles'
import { OrdersScreen } from './orders-screen'
import type { ComponentProps } from 'react'
import type { Permission, Role } from '@/lib/roles'
import type * as ApiClient from '@/lib/api-client'
import type { Order } from '@/types/order'
import type { OrdersPageSearchType } from '@/types/search'

const api = vi.hoisted(() => ({ get: vi.fn(), delete: vi.fn() }))
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClient>()),
  apiClient: api,
}))

// The URL search, which the screen reads and changes through the router
const router = vi.hoisted(() => ({ search: {}, navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  // Written as the address it leads to
  Link: ({
    to,
    params,
    ...props
  }: ComponentProps<'a'> & { to: string; params: { customerId: string } }) => (
    <a href={to.replace('$customerId', params.customerId)} {...props} />
  ),
  useNavigate: () => router.navigate,
  useSearch: () => router.search,
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

let role: Role
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({
    hasPermission: (permission: Permission) => hasPermission(role, permission),
  }),
}))

const DELIVERED: Order = {
  id: 7,
  customerId: 3,
  firstName: 'Mira',
  lastName: 'Ilieva',
  email: 'mira@example.com',
  status: 'delivered',
  paymentMethod: 'card',
  paymentStatus: 'paid',
  total: 12990,
  returnedTotal: 0,
  balance: 0,
  isCompleted: true,
  currency: 'EUR',
  itemCount: 2,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-05T10:00:00.000Z',
}
// Two of three sizes came back, and their price is still to be refunded
const RETURNED: Order = {
  ...DELIVERED,
  id: 8,
  firstName: 'Jonas',
  lastName: 'Weber',
  status: 'partially_returned',
  balance: -3380,
  isCompleted: false,
  // From before the shop changed its currency
  currency: 'GBP',
}
const CANCELLED: Order = {
  ...DELIVERED,
  id: 9,
  firstName: 'Lena',
  lastName: 'Koch',
  status: 'cancelled',
  paymentMethod: 'cash_on_delivery',
  paymentStatus: 'unpaid',
  isCompleted: false,
}

let orders: Array<Order>

beforeEach(async () => {
  vi.clearAllMocks()
  window.localStorage.clear()
  role = ROLES.ADMINISTRATOR
  orders = [DELIVERED, RETURNED, CANCELLED]
  api.get.mockImplementation((path: string) => {
    const customer = { id: 3, firstName: 'Mira', lastName: 'Ilieva' }
    const answers: Record<string, unknown> = {
      '/orders': { data: orders, total: orders.length },
      '/customers': { data: [customer], total: 1 },
      '/customers/3': { customer },
    }
    return path in answers
      ? Promise.resolve({ data: answers[path] })
      : Promise.reject(new ApiError('not_found', 404))
  })
  api.delete.mockResolvedValue({})
  await i18n.changeLanguage('en')
})

const renderScreen = async (search: OrdersPageSearchType = {}) => {
  router.search = search
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <OrdersScreen />
    </QueryClientProvider>,
  )
  await screen.findByRole('table')
}

const rowOf = (name: string) =>
  within(screen.getByText(name).closest('tr') as HTMLElement)

const openFilters = async () => {
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  return within(await screen.findByRole('dialog', { name: 'Filters' }))
}

const requestParams = () =>
  api.get.mock.calls.find(([path]) => path === '/orders')?.[1].params

describe('OrdersScreen', () => {
  it('shows the status, the payment and what is left to settle', async () => {
    await renderScreen()
    const delivered = rowOf('Mira Ilieva')
    expect(delivered.getByText('Delivered')).toBeTruthy()
    expect(delivered.getByText('Completed')).toBeTruthy()
    expect(delivered.getByText('€129.90')).toBeTruthy()

    const returned = rowOf('Jonas Weber')
    expect(returned.getByText('Partially returned')).toBeTruthy()
    expect(returned.queryByText('Completed')).toBeNull()
    // In the order's own currency
    expect(returned.getByText('To refund: £33.80')).toBeTruthy()

    expect(rowOf('Lena Koch').getByText('Cash on delivery')).toBeTruthy()
  })

  it('asks for the newest orders first', async () => {
    await renderScreen({ _page: 2 })
    expect(requestParams()).toMatchObject({
      page: 2,
      sort: 'createdAt',
      order: 'desc',
    })
    expect(screen.getByTitle('Sort descending')).toBeTruthy()
  })

  it('sends the days of the period as moments, the last one included', async () => {
    await renderScreen({
      status: 'shipped',
      customerId: 3,
      from: '2026-12-01',
      to: '2026-12-05',
      _sort: 'total',
      _order: 'asc',
    })
    // Sofia is two hours ahead of UTC in winter
    expect(requestParams()).toMatchObject({
      status: 'shipped',
      customerId: 3,
      from: '2026-11-30T22:00:00.000Z',
      to: '2026-12-05T22:00:00.000Z',
      sort: 'total',
      order: 'asc',
    })
    const panel = await openFilters()
    expect(panel.getByRole('button', { name: 'From: 1 Dec 2026' })).toBeTruthy()
    await waitFor(() =>
      expect(
        panel.getByRole<HTMLInputElement>('combobox', { name: 'Customer' })
          .value,
      ).toBe('Mira Ilieva'),
    )
  })

  it('leaves out a day in the URL that is not one', async () => {
    await renderScreen({ from: 2026 as never, to: '2026-02-31' })
    expect(requestParams()).toMatchObject({ from: undefined, to: undefined })
    const panel = await openFilters()
    expect(panel.getByRole('button', { name: 'From' })).toBeTruthy()
  })

  it('puts a chosen day and status in the URL, from the first page', async () => {
    await renderScreen({ _page: 3, to: '2026-12-20' })
    const panel = await openFilters()
    fireEvent.click(panel.getByRole('button', { name: 'To: 20 Dec 2026' }))
    fireEvent.click(
      await screen.findByRole('button', { name: /10 December 2026/ }),
    )
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/orders',
      search: { _page: 1, to: '2026-12-10' },
    })

    fireEvent.click(panel.getByRole('button', { name: 'Packed' }))
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/orders',
      search: { _page: 1, to: '2026-12-20', status: 'packed' },
    })

    fireEvent.click(panel.getByRole('button', { name: 'Clear: To' }))
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/orders',
      search: { _page: 1, to: undefined },
    })
  })

  it('deletes only a cancelled order, after a confirmation', async () => {
    await renderScreen()
    expect(screen.getAllByRole('button', { name: /^Actions/ })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Actions for order 9' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByText('Order 9, Lena Koch')).toBeTruthy()
    expect(api.delete).not.toHaveBeenCalled()

    orders = [DELIVERED]
    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText('Lena Koch')).toBeNull())
    expect(api.delete).toHaveBeenCalledWith('/orders/9')
    expect(toast.success).toHaveBeenCalled()
  })

  it('has no menu for a cancelled order with money to refund', async () => {
    orders = [{ ...CANCELLED, balance: -500 }]
    await renderScreen()
    expect(screen.queryByRole('button', { name: /^Actions/ })).toBeNull()
  })

  it('leads to the customer only for a role that may open one', async () => {
    await renderScreen()
    expect(
      screen.getByRole('link', { name: 'Mira Ilieva' }).getAttribute('href'),
    ).toBe('/customers/3')
  })

  it('is read only for a guest', async () => {
    role = ROLES.GUEST
    await renderScreen()
    expect(screen.queryByRole('link', { name: 'Mira Ilieva' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Actions/ })).toBeNull()
  })
})
