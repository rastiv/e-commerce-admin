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
import { accountingDays } from '@/lib/accounting-periods'
import { ROLES, hasPermission } from '@/lib/roles'
import { PaymentsScreen } from './payments-screen'
import type { ComponentProps } from 'react'
import type { Permission } from '@/lib/roles'
import type * as ApiClient from '@/lib/api-client'
import type * as Csv from '@/lib/csv'
import type { Payment, PaymentTotals } from '@/types/payment'
import type { PaymentsPageSearchType } from '@/types/search'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClient>()),
  apiClient: api,
}))

const router = vi.hoisted(() => ({ search: {}, navigate: vi.fn() }))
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
}))

const file = vi.hoisted(() => ({ download: vi.fn() }))
vi.mock('@/lib/csv', async (importOriginal) => ({
  ...(await importOriginal<typeof Csv>()),
  downloadCsv: file.download,
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({
    hasPermission: (permission: Permission) =>
      hasPermission(ROLES.ACCOUNTANT, permission),
  }),
}))

const PAID: Payment = {
  id: 1,
  orderId: 7,
  customerId: 3,
  firstName: 'Mira',
  lastName: 'Ilieva',
  type: 'paid',
  paymentMethod: 'card',
  amount: 12990,
  currency: 'EUR',
  vatRate: 2000,
  vat: 2165,
  userName: null,
  createdAt: '2026-11-01T10:00:00.000Z',
}
const REFUNDED: Payment = {
  ...PAID,
  id: 2,
  orderId: 8,
  firstName: 'Jonas',
  lastName: 'Weber',
  type: 'refunded',
  paymentMethod: 'bank_transfer',
  amount: 3380,
  vat: 563,
  userName: 'Oliver Grant',
}

let payments: Array<Payment>
let totals: Array<PaymentTotals>
let exported: () => Promise<unknown>

beforeEach(async () => {
  vi.clearAllMocks()
  window.localStorage.clear()
  payments = [PAID, REFUNDED]
  totals = [
    { currency: 'EUR', received: 12990, refunded: 3380, net: 9610, vat: 1602 },
  ]
  exported = () => Promise.resolve({ data: { data: payments } })
  api.get.mockImplementation((path: string) => {
    if (path === '/payments/export') return exported()
    return Promise.resolve({
      data:
        path === '/payments'
          ? { data: payments, total: payments.length, totals }
          : { currency: 'EUR' },
    })
  })
  await i18n.changeLanguage('en')
})

const renderScreen = async (search: PaymentsPageSearchType = {}) => {
  router.search = search
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <PaymentsScreen />
    </QueryClientProvider>,
  )
  await screen.findByRole('table')
}

const rowOf = (name: string) =>
  within(screen.getByRole('link', { name }).closest('tr') as HTMLElement)
const figure = (label: string) =>
  screen
    .getAllByText(label)
    .find(({ tagName }) => tagName === 'DT')
    ?.parentElement?.textContent.replace(label, '')

// As a browser does it, or Base UI ignores the click
const choose = async (filter: string, option: string) => {
  fireEvent.click(screen.getByRole('combobox', { name: filter }))
  const item = await screen.findByRole('option', { name: option })
  fireEvent.pointerDown(item)
  fireEvent.click(item)
}

describe('the journal of payments', () => {
  it('shows a refund below zero, and who settled each payment', async () => {
    await renderScreen()
    const paid = rowOf('Mira Ilieva')
    expect(paid.getByText('€129.90')).toBeTruthy()
    expect(paid.getByText('Card')).toBeTruthy()
    // Paid by card, with no one of the shop
    expect(paid.getByText('Customer')).toBeTruthy()

    const refunded = rowOf('Jonas Weber')
    expect(refunded.getByText('Refund')).toBeTruthy()
    expect(refunded.getByText('-€33.80')).toBeTruthy()
    expect(refunded.getByText('Oliver Grant')).toBeTruthy()
    expect(
      refunded.getByRole('link', { name: 'Order 8' }).getAttribute('href'),
    ).toBe('/orders/8')
  })

  it('sums up all that matches', async () => {
    await renderScreen()
    expect(figure('Received')).toBe('€129.90')
    expect(figure('Refunded')).toBe('€33.80')
    expect(figure('Net')).toBe('€96.10')
    expect(figure('VAT in the net')).toBe('€16.02')
  })

  it('keeps the currencies apart', async () => {
    totals.push({
      currency: 'GBP',
      received: 500,
      refunded: 0,
      net: 500,
      vat: 83,
    })
    await renderScreen()
    expect(figure('Received')).toBe('€129.90£5.00')
  })

  it('shows zeros and exports nothing when nothing matches', async () => {
    payments = []
    totals = []
    await renderScreen()
    await waitFor(() => expect(figure('Received')).toBe('€0.00'))
    expect(screen.getByText('No payments found')).toBeTruthy()
    expect(
      screen
        .getByRole('button', { name: 'Export CSV' })
        .hasAttribute('disabled'),
    ).toBe(true)
  })
})

describe('the filters', () => {
  it('asks for whole days in the time zone of the browser', async () => {
    await renderScreen({ from: '2026-11-01', to: '2026-11-30', type: 'paid' })
    expect(api.get).toHaveBeenCalledWith('/payments', {
      params: expect.objectContaining({
        type: 'paid',
        sort: 'createdAt',
        order: 'desc',
        from: '2026-10-31T22:00:00.000Z',
        to: '2026-11-30T22:00:00.000Z',
      }),
    })
  })

  it('chooses a whole month at once, and clears it', async () => {
    await renderScreen({ type: 'refunded', _page: 3 })
    await choose('Period', 'Last month')
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/payments',
      search: { type: 'refunded', ...accountingDays('last_month'), _page: 1 },
    })
  })

  it('shows the period that the days make', async () => {
    await renderScreen(accountingDays('this_quarter'))
    expect(
      screen.getByRole('combobox', { name: 'Period' }).textContent,
    ).toContain('This quarter')
    await choose('Period', 'All')
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/payments',
      search: { from: undefined, to: undefined, _page: 1 },
    })
  })

  it('filters by the type', async () => {
    await renderScreen()
    await choose('Type', 'Refund')
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/payments',
      search: { type: 'refunded', _page: 1 },
    })
  })
})

describe('the export', () => {
  it('writes all that matches, with refunds below zero', async () => {
    await renderScreen({
      from: '2026-11-01',
      to: '2026-11-30',
      type: 'refunded',
      _page: 2,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }))
    await waitFor(() => expect(file.download).toHaveBeenCalled())
    expect(api.get).toHaveBeenCalledWith('/payments/export', {
      params: {
        q: undefined,
        type: 'refunded',
        paymentMethod: undefined,
        from: '2026-10-31T22:00:00.000Z',
        to: '2026-11-30T22:00:00.000Z',
      },
    })
    expect(file.download).toHaveBeenCalledWith(
      'payments_2026-11-01_2026-11-30.csv',
      [
        'Date,Order,Customer,Type,Payment method,Amount,Currency,VAT %,VAT,Settled by',
        '2026-11-01 12:00,7,Mira Ilieva,Payment,Card,129.9,EUR,20,21.65,Customer',
        '2026-11-01 12:00,8,Jonas Weber,Refund,Bank transfer,-33.8,EUR,20,-5.63,Oliver Grant',
      ].join('\r\n'),
    )
  })

  it('says when there is too much for one file', async () => {
    exported = () => Promise.reject(new ApiError('export_limit', 409, 5000))
    await renderScreen()
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }))
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('up to 5,000 payments'),
      ),
    )
    expect(file.download).not.toHaveBeenCalled()
  })
})
