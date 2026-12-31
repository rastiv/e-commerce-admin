import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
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
import { rememberOrdersOrigin } from '@/lib/orders-origin'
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
const router = vi.hoisted(() => ({
  search: {},
  navigate: vi.fn(),
  history: { push: vi.fn() },
}))
vi.mock('@tanstack/react-router', () => ({
  // Written as the address it leads to
  Link: ({
    to,
    params,
    ...props
  }: ComponentProps<'a'> & {
    to: string
    params: Record<string, string>
  }) => <a href={to.replace(/\$(\w+)/, (_, key) => params[key])} {...props} />,
  useNavigate: () => router.navigate,
  useSearch: () => router.search,
  useRouter: () => router,
  useCanGoBack: () => false,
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
  discountCode: null,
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
    const answers: Record<string, unknown> = {
      '/orders': { data: orders, total: orders.length },
      '/settings/currency': { currency: 'EUR' },
      '/orders/filters': {
        shippingMethods: [{ id: 2, name: 'Home delivery' }],
        discounts: [{ id: 6, code: 'BLACK20' }],
        maxTotal: 29870,
      },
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

// Base UI ignores a click on an option that had no pointerdown
const choose = async (select: HTMLElement, name: string) => {
  fireEvent.click(select)
  const option = await screen.findByRole('option', { name })
  fireEvent.pointerDown(option, { pointerType: 'mouse' })
  fireEvent.click(option)
}

const requestParams = () =>
  api.get.mock.calls.find(([path]) => path === '/orders')?.[1].params

describe('OrdersScreen', () => {
  it('shows the status, the payment and what is left to settle', async () => {
    await renderScreen()
    const delivered = rowOf('Mira Ilieva')
    expect(delivered.getByText('Completed')).toBeTruthy()
    expect(delivered.queryByText('Delivered')).toBeNull()
    expect(delivered.getByText('€129.90')).toBeTruthy()

    const returned = rowOf('Jonas Weber')
    expect(returned.getByText('Partially returned')).toBeTruthy()
    expect(returned.queryByText('Completed')).toBeNull()
    // In the order's own currency
    expect(returned.getByText('To refund: £33.80')).toBeTruthy()

    // Only the name, without the email
    expect(delivered.queryByText('mira@example.com')).toBeNull()
  })

  it('hides the payment method until it is chosen', async () => {
    const headers = () =>
      screen.getAllByRole('columnheader').map((header) => header.textContent)
    await renderScreen()
    expect(headers()).not.toContain('Payment method')
    expect(screen.queryByText('Cash on delivery')).toBeNull()

    cleanup()
    window.localStorage.setItem('tableColumns', '{"orders-2":[]}')
    await renderScreen()
    expect(headers()[headers().indexOf('Payment') + 1]).toBe('Payment method')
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
      status: 'completed',
      from: '2026-12-01',
      to: '2026-12-05',
      _sort: 'total',
      _order: 'asc',
    })
    // Sofia is two hours ahead of UTC in winter
    expect(requestParams()).toMatchObject({
      status: 'completed',
      from: '2026-11-30T22:00:00.000Z',
      to: '2026-12-05T22:00:00.000Z',
      sort: 'total',
      order: 'asc',
    })
    const panel = await openFilters()
    expect(panel.getByRole('button', { name: 'From: 1 Dec 2026' })).toBeTruthy()
    expect(panel.getByRole('combobox', { name: 'Status' }).textContent).toBe(
      'Completed',
    )
    // The search finds the customer
    expect(panel.queryByRole('combobox', { name: 'Customer' })).toBeNull()
  })

  it('filters by how the order is paid and delivered', async () => {
    await renderScreen({ paymentMethod: 'card' })
    const panel = await openFilters()
    const payment = panel.getByRole('combobox', { name: 'Payment method' })
    expect(payment.textContent).toBe('Card')
    await choose(payment, 'All')
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/orders',
      search: { _page: 1, paymentMethod: undefined },
    })

    await choose(
      panel.getByRole('combobox', { name: 'Delivery method' }),
      'Home delivery',
    )
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/orders',
      search: { _page: 1, paymentMethod: 'card', shippingMethodId: 2 },
    })
  })

  it('filters by the orders with money to refund', async () => {
    await renderScreen({ paymentStatus: 'refund_due' })
    expect(requestParams()).toMatchObject({ paymentStatus: 'refund_due' })
    const panel = await openFilters()
    expect(panel.getByRole('combobox', { name: 'Payment' }).textContent).toBe(
      'To refund',
    )
  })

  it('filters by a promo code', async () => {
    await renderScreen({ discountId: 6 })
    expect(requestParams()).toMatchObject({ discountId: 6 })
    const panel = await openFilters()
    const code = panel.getByRole('combobox', { name: 'Discount code' })
    await waitFor(() => expect(code.textContent).toBe('BLACK20'))
    await choose(code, 'All')
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/orders',
      search: { _page: 1, discountId: undefined },
    })
  })

  it('filters by an amount up to the highest one', async () => {
    await renderScreen({ maxTotal: 10000, minTotal: 'x' as never })
    expect(requestParams()).toMatchObject({
      minTotal: undefined,
      maxTotal: 10000,
    })
    const panel = await openFilters()
    const amount = within(panel.getByRole('group', { name: 'Total' }))
    expect(await amount.findByText('€0.00 – €100.00')).toBeTruthy()
    const from = amount.getByLabelText<HTMLInputElement>('From')
    const to = amount.getByLabelText<HTMLInputElement>('To')
    // The highest total, up to the next step
    expect(to.max).toBe('30000')

    fireEvent.change(from, { target: { value: '5000' } })
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/orders',
      search: { _page: 1, minTotal: 5000, maxTotal: 10000 },
    })
    // At the end there is no limit
    fireEvent.change(to, { target: { value: '30000' } })
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/orders',
      search: { _page: 1, minTotal: 5000, maxTotal: undefined },
    })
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

    await choose(panel.getByRole('combobox', { name: 'Status' }), 'Packed')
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

  it.each([
    ['is not cancelled', DELIVERED, /^Only a cancelled order/],
    [
      'was paid once',
      { ...CANCELLED, paymentStatus: 'refunded' as const },
      /^Money was paid/,
    ],
  ])(
    'says why an order that %s cannot be deleted',
    async (_, order, reason) => {
      orders = [order]
      await renderScreen()
      fireEvent.click(screen.getByRole('button', { name: /^Actions/ }))
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
      const dialog = within(await screen.findByRole('dialog'))
      expect(dialog.getByText(reason)).toBeTruthy()
      fireEvent.click(dialog.getByRole('button', { name: 'OK' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(api.delete).not.toHaveBeenCalled()
    },
  )

  it('leads to the customer', async () => {
    await renderScreen()
    expect(
      screen.getByRole('link', { name: 'Mira Ilieva' }).getAttribute('href'),
    ).toBe('/customers/3')
  })

  it('leads to the page of an order', async () => {
    await renderScreen()
    expect(
      screen.getByRole('link', { name: 'Order 7' }).getAttribute('href'),
    ).toBe('/orders/7')
  })

  it('is read only for an accountant', async () => {
    role = ROLES.ACCOUNTANT
    await renderScreen()
    fireEvent.click(screen.getByRole('button', { name: 'Actions for order 7' }))
    const view = await screen.findByRole('menuitem', { name: 'View' })
    expect(view.getAttribute('href')).toBe('/orders/7')
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBeNull()
  })

  it('leads back to the discount that opened its orders', async () => {
    window.history.replaceState(null, '', '/discounts?_page=2&status=active')
    rememberOrdersOrigin(6)
    // Also after the other filters change
    await renderScreen({ discountId: 6, status: 'new' })
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }))
    expect(router.history.push).toHaveBeenCalledWith(
      '/discounts?_page=2&status=active',
    )
  })

  it('has no way back for the orders of another code, or of all', async () => {
    rememberOrdersOrigin(6)
    await renderScreen({ discountId: 7 })
    expect(screen.queryByRole('button', { name: 'Go back' })).toBeNull()
    cleanup()
    await renderScreen()
    expect(screen.queryByRole('button', { name: 'Go back' })).toBeNull()
  })
})
