import { Suspense } from 'react'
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
import { rememberList } from '@/lib/last-list'
import { ROLES, hasPermission } from '@/lib/roles'
import { OrderScreen } from './order-screen'
import type { ComponentProps } from 'react'
import type { Permission, Role } from '@/lib/roles'
import type * as ApiClient from '@/lib/api-client'
import type { OrderDetails, OrderItem } from '@/types/order'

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

const navigate = vi.hoisted(() => vi.fn())
const history = vi.hoisted(() => ({ canGoBack: false, back: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    params,
    search,
    ...props
  }: ComponentProps<'a'> & {
    to: string
    search?: Record<string, string>
    params: Record<string, string>
  }) => (
    <a
      href={`${to.replace(/\$(\w+)/, (_, key) => params[key])}?${new URLSearchParams(search)}`}
      {...props}
    />
  ),
  useCanGoBack: () => history.canGoBack,
  useRouter: () => ({ history }),
  useNavigate: () => navigate,
  useParams: () => ({ orderId: '7' }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

let role: Role
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({
    hasPermission: (permission: Permission) => hasPermission(role, permission),
  }),
}))

const item = (id: number, size: string): OrderItem => ({
  id,
  variantId: id,
  productId: 1,
  name: 'Tempo shoes',
  sku: `T-${size}`,
  color: 'red',
  size,
  price: 10000,
  quantity: 1,
  returnedQuantity: 0,
})

// Three sizes of one product, paid by card
const NEW: OrderDetails = {
  id: 7,
  version: 4,
  customerId: 3,
  firstName: 'Mira',
  lastName: 'Ilieva',
  email: 'mira@example.com',
  phone: null,
  country: 'BG',
  city: 'Sofia',
  postalCode: '1000',
  address: '1 Test Street',
  status: 'new',
  paymentMethod: 'card',
  paymentStatus: 'paid',
  shippingName: 'To an address',
  currency: 'EUR',
  discountCode: null,
  discountTotal: 0,
  vatRate: 2000,
  itemsTotal: 30000,
  shippingPrice: 590,
  paymentFee: 0,
  total: 30590,
  returnedTotal: 0,
  paidTotal: 30590,
  refundedTotal: 0,
  balance: 0,
  returnDays: 15,
  deliveredAt: null,
  returnUntil: null,
  isCompleted: false,
  note: null,
  items: [item(1, '42'), item(2, '43'), item(3, '44')],
  events: [
    {
      id: 1,
      type: 'created',
      userName: null,
      details: { amount: 30590 },
      createdAt: '2026-12-01T10:00:00.000Z',
    },
  ],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
}
const delivered = (more: Partial<OrderDetails> = {}): OrderDetails => ({
  ...NEW,
  status: 'delivered',
  deliveredAt: new Date().toISOString(),
  returnUntil: '2099-01-01T10:00:00.000Z',
  ...more,
})

let order: OrderDetails

beforeEach(async () => {
  vi.clearAllMocks()
  localStorage.clear()
  history.canGoBack = false
  role = ROLES.ADMINISTRATOR
  order = NEW
  api.get.mockImplementation(() => Promise.resolve({ data: { order } }))
  api.post.mockResolvedValue({})
  api.patch.mockResolvedValue({})
  api.delete.mockResolvedValue({})
  await i18n.changeLanguage('en')
})

const renderScreen = async (shown: OrderDetails = NEW) => {
  order = shown
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <Suspense>
        <OrderScreen />
      </Suspense>
    </QueryClientProvider>,
  )
  await screen.findByRole('heading', { name: 'Order 7' })
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }))
const dialog = async () => within(await screen.findByRole('dialog'))
const buttons = () =>
  screen.getAllByRole('button').map((button) => button.textContent)

describe('OrderScreen', () => {
  it('shows the items, the totals and the VAT in them', async () => {
    await renderScreen()
    const items = within(screen.getByRole('list', { name: 'Items' }))
    expect(items.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('VAT 20% included').parentElement?.textContent)
      // 305.90 / 6
      .toContain('€50.98')
    expect(screen.getByText('Nothing left to settle')).toBeTruthy()
  })

  it('moves to the next status after it says what follows', async () => {
    await renderScreen()
    click('Start processing')
    const confirm = await dialog()
    expect(confirm.getByText(/can no longer be changed/)).toBeTruthy()
    expect(confirm.getByText(/no way back/)).toBeTruthy()
    expect(api.post).not.toHaveBeenCalled()

    order = { ...NEW, status: 'processing', version: 5 }
    fireEvent.click(confirm.getByRole('button', { name: 'Start processing' }))
    // The page loads the order again
    expect(
      await screen.findByRole('button', { name: 'Mark as packed' }),
    ).toBeTruthy()
    expect(api.post).toHaveBeenCalledWith('/orders/7/status', {
      version: 4,
      status: 'processing',
    })
  })

  it('says what a cancel does to the stock and the money', async () => {
    await renderScreen({
      ...NEW,
      // One whose variant is deleted
      items: [
        item(1, '42'),
        item(2, '43'),
        { ...item(3, '44'), variantId: null },
      ],
    })
    click('Cancel order')
    const confirm = await dialog()
    expect(confirm.getByText('2 items go back in stock.')).toBeTruthy()
    expect(confirm.getByText('€305.90 is then to be refunded.')).toBeTruthy()

    fireEvent.click(confirm.getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.post).not.toHaveBeenCalled()
  })

  it('returns two of three sizes, and shows what is to be refunded', async () => {
    await renderScreen(delivered())
    click('Return')
    const form = await dialog()
    const submit = () =>
      form.getByRole<HTMLButtonElement>('button', { name: /^Return/ })
    expect(submit().disabled).toBe(true)

    for (const size of ['43', '44']) {
      fireEvent.click(
        form.getByRole('button', { name: `One more of Tempo shoes, ${size}` }),
      )
    }
    // The shipping stays with the customer
    expect(form.getByText('€200.00')).toBeTruthy()
    fireEvent.click(submit())
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/orders/7/returns', {
        version: 4,
        items: [
          { id: 2, quantity: 1 },
          { id: 3, quantity: 1 },
        ],
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('gives the shipping back when everything is returned', async () => {
    await renderScreen(delivered())
    click('Return')
    const form = await dialog()
    fireEvent.click(form.getByRole('button', { name: 'Select all' }))
    expect(form.getByText('€305.90')).toBeTruthy()
    expect(form.getByText(/the shipping is not charged/)).toBeTruthy()
    expect(form.getByRole('button', { name: 'Return 3 items' })).toBeTruthy()
  })

  it('shows what is left to pay after a return of an unpaid order', async () => {
    await renderScreen(delivered({ paidTotal: 0, balance: 30590 }))
    click('Return')
    const form = await dialog()
    fireEvent.click(
      form.getByRole('button', { name: 'One more of Tempo shoes, 42' }),
    )
    expect(form.getByText('Left for the customer to pay')).toBeTruthy()
    expect(form.getByText('€205.90')).toBeTruthy()
  })

  it('refunds an item less its share of the discount', async () => {
    await renderScreen(
      delivered({
        discountCode: 'SALE10',
        discountTotal: 3000,
        total: 27590,
        paidTotal: 27590,
      }),
    )
    expect(screen.getByText('Discount SALE10')).toBeTruthy()
    expect(screen.getByText('-€30.00')).toBeTruthy()
    click('Return')
    const form = await dialog()
    fireEvent.click(
      form.getByRole('button', { name: 'One more of Tempo shoes, 42' }),
    )
    expect(form.getByText('€90.00')).toBeTruthy()
  })

  it('refunds what is owed', async () => {
    await renderScreen(
      delivered({
        status: 'partially_returned',
        returnedTotal: 20000,
        balance: -20000,
      }),
    )
    click('Refund €200.00')
    const confirm = await dialog()
    fireEvent.click(confirm.getByRole('button', { name: 'Refund €200.00' }))
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/orders/7/payment', {
        version: 4,
        action: 'refund',
      }),
    )
  })

  it('loads the order again when someone else has changed it', async () => {
    await renderScreen()
    api.post.mockRejectedValue(new ApiError('order_changed', 409))
    click('Start processing')
    order = { ...NEW, status: 'cancelled', version: 5 }
    fireEvent.click(
      (await dialog()).getByRole('button', { name: 'Start processing' }),
    )
    await screen.findByText('Cancelled')
    expect(vi.mocked(toast.error).mock.lastCall?.[0]).toContain(
      'Someone else changed the order',
    )
  })

  it('lists the history from the last step, with the returned sizes', async () => {
    await renderScreen(
      delivered({
        isCompleted: true,
        deliveredAt: '2026-12-05T10:00:00.000Z',
        returnUntil: '2026-12-20T10:00:00.000Z',
        events: [
          ...NEW.events,
          {
            id: 2,
            type: 'returned',
            userName: 'Ada Lovelace',
            details: { amount: 10000, items: [{ sku: 'T-43', quantity: 1 }] },
            createdAt: '2026-12-10T10:00:00.000Z',
          },
          {
            id: 3,
            type: 'edited',
            userName: 'Ada Lovelace',
            details: { fields: ['firstName', 'lastName', 'note'] },
            createdAt: '2026-12-25T10:00:00.000Z',
          },
        ],
      }),
    )
    const steps = within(screen.getByRole('list', { name: 'History' }))
      .getAllByRole('listitem')
      .map((step) => step.textContent)
    expect(steps).toHaveLength(4)
    expect(steps[0]).toContain('recipient, note')
    // Worked out, when the time for a return ended
    expect(steps[1]).toContain('Completed20 Dec 2026')
    expect(steps[2]).toContain('Ada Lovelace€100.001 × Tempo shoes, Red, 43')
    expect(steps[3]).toContain('Customer')
    // The time for a return is over
    expect(screen.queryByRole('button', { name: 'Return' })).toBeNull()
  })

  it('saves the note', async () => {
    await renderScreen()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Call first' },
    })
    click('Save')
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/orders/7', {
        version: 4,
        note: 'Call first',
      }),
    )
  })

  it('deletes a cancelled order and goes back to the filtered list', async () => {
    rememberList('/orders', { status: 'cancelled' })
    await renderScreen({
      ...NEW,
      status: 'cancelled',
      paidTotal: 0,
      balance: 0,
    })
    click('Delete')
    fireEvent.click((await dialog()).getByRole('button', { name: 'Delete' }))
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({
        to: '/orders',
        search: { status: 'cancelled' },
      }),
    )
    expect(api.delete).toHaveBeenCalledWith('/orders/7')
  })

  it('lets the accountant only settle the payment', async () => {
    role = ROLES.ACCOUNTANT
    await renderScreen(delivered({ balance: -500, note: 'Call first' }))
    expect(buttons()).toEqual(['Go back', 'Refund €5.00'])
    expect(
      screen.getAllByRole('link').map((link) => link.getAttribute('href')),
    ).toEqual(['/customers/3?'])
    expect(screen.getByText('Call first')).toBeTruthy()
  })

  it('leaves the payment out for a moderator', async () => {
    role = ROLES.MODERATOR
    await renderScreen(delivered({ balance: -500 }))
    expect(buttons()).toEqual(['Go back', 'Return'])
  })

  it('offers only what the status allows', async () => {
    await renderScreen({ ...NEW, status: 'shipped' })
    expect(buttons()).toEqual(['Go back', 'Return', 'Mark as delivered'])
  })

  it('goes back to where the user came from', async () => {
    history.canGoBack = true
    await renderScreen()
    click('Go back')
    expect(history.back).toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('goes to the list when nothing was open before the page', async () => {
    rememberList('/orders', { status: 'new' })
    await renderScreen()
    click('Go back')
    expect(history.back).not.toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledWith({
      to: '/orders',
      search: { status: 'new' },
    })
  })
})
