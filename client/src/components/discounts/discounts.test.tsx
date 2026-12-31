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
import { DiscountEditor } from './discount-editor'
import { DiscountsScreen } from './discounts-screen'
import type { ComponentProps, ReactNode } from 'react'
import type * as ApiClient from '@/lib/api-client'
import type { Discount } from '@/types/discount'
import type { DiscountsPageSearchType } from '@/types/search'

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

const router = vi.hoisted(() => ({
  search: {},
  navigate: vi.fn(),
  invalidate: vi.fn(),
}))
vi.mock('@tanstack/react-router', () => ({
  // Written as the address it leads to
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
      href={
        to.replace(/\$(\w+)/, (_, key) => params[key]) +
        (search ? `?${new URLSearchParams(search)}` : '')
      }
      {...props}
    />
  ),
  useNavigate: () => router.navigate,
  useSearch: () => router.search,
  useRouter: () => router,
  useLocation: () => ({ pathname: '/discounts/1' }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({ hasPermission: () => true }),
}))

const BLACK: Discount = {
  id: 6,
  code: 'BLACK20',
  description: 'Black Friday',
  type: 'percent',
  value: 20,
  minTotal: 5000,
  segments: ['regular', 'vip'],
  startsAt: '2026-11-25T22:00:00.000Z',
  endsAt: '2026-11-30T22:00:00.000Z',
  maxUses: 200,
  oncePerCustomer: true,
  isActive: true,
  status: 'expired',
  usedCount: 18,
  revenue: 90050,
  createdAt: '2026-11-16T08:00:00.000Z',
  updatedAt: '2026-11-16T08:00:00.000Z',
}
const GIFT: Discount = {
  ...BLACK,
  id: 7,
  code: 'GIFT5',
  description: null,
  type: 'amount',
  value: 500,
  minTotal: null,
  segments: [],
  startsAt: null,
  endsAt: null,
  maxUses: null,
  oncePerCustomer: false,
  status: 'active',
  usedCount: 0,
  revenue: 0,
}

beforeEach(async () => {
  vi.clearAllMocks()
  window.localStorage.clear()
  api.get.mockImplementation((path: string) =>
    Promise.resolve({
      data:
        path === '/settings/currency'
          ? { currency: 'EUR' }
          : { data: [BLACK, GIFT], total: 2 },
    }),
  )
  await i18n.changeLanguage('en')
})

const renderWithClient = (children: ReactNode) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {children}
    </QueryClientProvider>,
  )

const renderList = async (search: DiscountsPageSearchType = {}) => {
  router.search = search
  renderWithClient(<DiscountsScreen />)
  await screen.findByRole('table')
}

const rowOf = (code: string) =>
  within(screen.getByText(code).closest('tr') as HTMLElement)

const chooseAction = async (code: string, name: string) => {
  fireEvent.click(screen.getByRole('button', { name: `Actions for ${code}` }))
  fireEvent.click(await screen.findByRole('menuitem', { name }))
}

describe('DiscountsScreen', () => {
  it('shows the terms, the uses and the revenue', async () => {
    await renderList()
    const black = rowOf('BLACK20')
    for (const text of [
      '20%',
      'From €50.00',
      'Expired',
      'Regular, VIP',
      'Once per customer',
      '26 Nov 2026, 00:00',
      '30 Nov 2026, 23:59',
      '18 of 200',
      '€900.50',
    ]) {
      expect(await black.findByText(text)).toBeTruthy()
    }
    const gift = rowOf('GIFT5')
    for (const text of ['€5.00', 'Active', 'Everyone', 'No end date', '0']) {
      expect(gift.getByText(text)).toBeTruthy()
    }
    expect(
      screen.getByRole('link', { name: 'BLACK20' }).getAttribute('href'),
    ).toBe('/discounts/6')
  })

  it('asks for the newest first, and filters by the status', async () => {
    await renderList({ _page: 2, status: 'active' })
    expect(api.get).toHaveBeenCalledWith('/discounts', {
      params: expect.objectContaining({
        page: 2,
        sort: 'createdAt',
        order: 'desc',
        status: 'active',
      }),
    })
    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    const select = await screen.findByRole('combobox', { name: 'Status' })
    expect(select.textContent).toBe('Active')
    fireEvent.click(select)
    const option = await screen.findByRole('option', { name: 'Used up' })
    fireEvent.pointerDown(option, { pointerType: 'mouse' })
    fireEvent.click(option)
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/discounts',
      search: { _page: 1, status: 'used_up' },
    })
  })

  it('leads to the orders with the code', async () => {
    await renderList()
    fireEvent.click(screen.getByRole('button', { name: 'Actions for BLACK20' }))
    const link = await screen.findByRole('menuitem', { name: 'Orders' })
    expect(link.getAttribute('href')).toBe('/orders?discountId=6')
  })

  it('switches a discount off', async () => {
    api.patch.mockResolvedValue({ data: { discount: GIFT } })
    await renderList()
    await chooseAction('GIFT5', 'Switch off')
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/discounts/7', {
        isActive: false,
      }),
    )
  })

  it('deletes one without orders, after a confirmation', async () => {
    api.delete.mockResolvedValue({})
    await renderList()
    await chooseAction('GIFT5', 'Delete')
    const dialog = within(await screen.findByRole('dialog'))
    expect(api.delete).not.toHaveBeenCalled()
    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/discounts/7'))
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
  })

  it('says why one with orders cannot be deleted', async () => {
    await renderList()
    await chooseAction('BLACK20', 'Delete')
    expect(await screen.findByText(/^There are orders/)).toBeTruthy()
    expect(api.delete).not.toHaveBeenCalled()
  })

  it('says it also when only cancelled orders have the code', async () => {
    api.delete.mockRejectedValue(new ApiError('has_orders', 409, 1))
    await renderList()
    await chooseAction('GIFT5', 'Delete')
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText(/^There are orders/)).toBeTruthy()
    expect(toast.error).not.toHaveBeenCalled()
  })
})

describe('DiscountEditor', () => {
  const type = (label: string | RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  const save = () =>
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])

  it('creates a discount for the chosen segments', async () => {
    api.post.mockResolvedValue({ data: { discount: GIFT } })
    renderWithClient(<DiscountEditor />)
    type('Code', 'spring10')
    type('Percent (%)', '10')
    fireEvent.click(screen.getByRole('button', { name: 'VIP' }))
    fireEvent.click(screen.getByRole('button', { name: 'New' }))
    save()
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/discounts',
        expect.objectContaining({
          code: 'SPRING10',
          type: 'percent',
          value: 10,
          segments: ['new', 'vip'],
          startsAt: null,
          isActive: true,
        }),
      ),
    )
    await waitFor(() =>
      expect(router.navigate).toHaveBeenCalledWith({ to: '/discounts' }),
    )
  })

  it('shows a taken code next to its field', async () => {
    api.post.mockRejectedValue(new ApiError('code_taken', 409))
    renderWithClient(<DiscountEditor />)
    type('Code', 'GIFT5')
    type('Percent (%)', '10')
    save()
    expect(
      await screen.findByText('Another discount has this code'),
    ).toBeTruthy()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('keeps the limit from going below the uses', async () => {
    renderWithClient(<DiscountEditor discount={BLACK} />)
    expect(screen.getByText('18 of 200')).toBeTruthy()
    type('Total uses', '10')
    save()
    expect(
      await screen.findByText('It has been used more times already'),
    ).toBeTruthy()
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('sets the period to the minute', async () => {
    api.patch.mockResolvedValue({ data: { discount: BLACK } })
    renderWithClient(<DiscountEditor discount={BLACK} />)
    expect(screen.getByLabelText<HTMLInputElement>('End time').value).toBe(
      '23:59',
    )
    type('Start time', '830')
    fireEvent.blur(screen.getByLabelText('Start time'))
    expect(screen.getByLabelText<HTMLInputElement>('Start time').value).toBe(
      '08:30',
    )
    type('End time', '')
    save()
    expect(await screen.findByText('Enter a time such as 18:30')).toBeTruthy()
    expect(api.patch).not.toHaveBeenCalled()
    type('End time', '18:00')
    save()
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/discounts/6',
        expect.objectContaining({
          startsAt: '2026-11-26T06:30:00.000Z',
          endsAt: '2026-11-30T16:01:00.000Z',
        }),
      ),
    )
  })

  it('starts a chosen day at midnight and ends it at 23:59', async () => {
    renderWithClient(<DiscountEditor />)
    for (const [label, time, value] of [
      ['From', 'Start time', '00:00'],
      ['To', 'End time', '23:59'],
    ]) {
      expect(screen.queryByLabelText(time)).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: label }))
      const today = await screen.findByRole('button', { name: /^Today/ })
      fireEvent.click(today)
      expect(screen.getByLabelText<HTMLInputElement>(time).value).toBe(value)
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: /^Today/ })).toBeNull(),
      )
    }
  })

  it('lets the period be in the next years', async () => {
    renderWithClient(<DiscountEditor />)
    fireEvent.click(screen.getByRole('button', { name: 'From' }))
    const year = new Date().getFullYear() + 1
    fireEvent.change(await screen.findByRole('combobox', { name: /year/i }), {
      target: { value: String(year) },
    })
    fireEvent.change(screen.getByRole('combobox', { name: /month/i }), {
      target: { value: '2' },
    })
    fireEvent.click(screen.getByRole('button', { name: /15 March/ }))
    expect(
      screen.getByRole('button', { name: new RegExp(`^From: 15 Mar ${year}`) }),
    ).toBeTruthy()

    // The end opens on the month of the start
    fireEvent.click(screen.getByRole('button', { name: 'To' }))
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLSelectElement>('combobox', { name: /year/i })
          .value,
      ).toBe(String(year)),
    )
  })

  it('takes out the last day of the period', async () => {
    api.patch.mockResolvedValue({
      data: { discount: { ...BLACK, endsAt: null } },
    })
    renderWithClient(<DiscountEditor discount={BLACK} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear: To' }))
    save()
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/discounts/6',
        expect.objectContaining({ startsAt: BLACK.startsAt, endsAt: null }),
      ),
    )
    await waitFor(() => expect(router.invalidate).toHaveBeenCalled())
  })
})
