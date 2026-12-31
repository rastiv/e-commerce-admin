import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/lib/i18n'
import { ApiError } from '@/lib/api-client'
import { createFormatters } from '@/lib/format'
import { ROLES, hasPermission } from '@/lib/roles'
import { DashboardScreen } from './dashboard-screen'
import type { ComponentProps } from 'react'
import type { Permission, Role } from '@/lib/roles'
import type * as ApiClient from '@/lib/api-client'
import type { DashboardTasks, Sales } from '@/types/dashboard'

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
    params = {},
    search,
    ...props
  }: ComponentProps<'a'> & {
    to: string
    params?: Record<string, string>
    search?: Record<string, string>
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
}))

let role: Role
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({
    currentUser: { firstName: 'Ada', lastName: 'Lovelace' },
    hasPermission: (permission: Permission) => hasPermission(role, permission),
  }),
}))

// jsdom does no layout: the chart gets a width of its own
vi.stubGlobal(
  'ResizeObserver',
  class {
    constructor(private callback: (entries: Array<unknown>) => void) {}
    observe() {
      this.callback([{ contentRect: { width: 764 } }])
    }
    unobserve() {}
    disconnect() {}
  },
)

let sales: Sales
let tasks: DashboardTasks

beforeEach(async () => {
  vi.clearAllMocks()
  role = ROLES.ADMINISTRATOR
  router.search = { period: '7d' }
  sales = {
    columns: [0, 0, 50000, 0, 70000, 0, 0].map((amount, index) => ({
      start: `day ${index}`,
      sales: amount,
      orderCount: amount ? 4 : 0,
    })),
    products: [
      { id: 5, name: 'Tempo', imageUrl: null, quantity: 12, sales: 90000 },
    ],
    customers: [
      {
        id: 3,
        firstName: 'Mira',
        lastName: 'Ilieva',
        orderCount: 1,
        sales: 30000,
      },
    ],
  }
  tasks = {
    orders: { new: 2, processing: 5, packed: 0, refundDue: 3 },
    lowStock: 4,
  }
  api.get.mockImplementation((path: string) => {
    const answers: Record<string, unknown> = {
      '/dashboard/sales': sales,
      '/dashboard/tasks': tasks,
      '/settings/currency': { currency: 'EUR' },
    }
    return Promise.resolve({ data: answers[path] })
  })
  await i18n.changeLanguage('en')
})

const renderScreen = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <DashboardScreen />
    </QueryClientProvider>,
  )
}
describe('DashboardScreen', () => {
  it('asks for the days of the period, and changes it in the URL', async () => {
    renderScreen()
    await screen.findByText('Tempo')
    const [, { params }] = api.get.mock.calls.find(
      ([path]) => path === '/dashboard/sales',
    )!
    expect(params.bounds.split(',')).toHaveLength(8)
    const dayAgo = (days: number) => {
      const now = new Date()
      return createFormatters('en').formatDate(
        new Date(now.getFullYear(), now.getMonth(), now.getDate() - days),
      )
    }
    expect(screen.getByText(`${dayAgo(6)} – ${dayAgo(0)}`)).toBeTruthy()

    const period = screen.getByRole('button', { name: '12 months' })
    expect(period.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(period)
    expect(router.navigate).toHaveBeenCalledWith({
      to: '.',
      search: { period: '12m' },
    })
    // The chosen one stays chosen
    router.navigate.mockClear()
    fireEvent.click(screen.getByRole('button', { name: '7 days' }))
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('takes a period of two days, clicked in any order', async () => {
    router.search = { from: '2026-11-10', to: '2026-11-20' }
    renderScreen()
    expect(await screen.findByText('10 Nov 2026 – 20 Nov 2026')).toBeTruthy()
    expect(
      screen
        .getAllByRole('button', { pressed: false })
        .map(({ textContent }) => textContent),
    ).toEqual(['7 days', '30 days', '90 days', '12 months'])

    fireEvent.click(screen.getByRole('button', { name: 'From – to' }))
    await screen.findByText('Choose the first day')
    const day = (date: string) =>
      document.querySelector(`[data-day="${date}"] button`)!
    fireEvent.click(day('2026-11-18'))
    screen.getByText('Choose the last day')
    expect(router.navigate).not.toHaveBeenCalled()
    fireEvent.click(day('2026-11-12'))
    expect(router.navigate).toHaveBeenCalledWith({
      to: '.',
      search: { from: '2026-11-12', to: '2026-11-18' },
    })
  })

  it('names a period of one day once', async () => {
    router.search = { from: '2026-11-10', to: '2026-11-10' }
    renderScreen()
    expect(await screen.findByText('10 Nov 2026')).toBeTruthy()
  })

  it('has the numbers of the chart in a table and at the arrow keys', async () => {
    renderScreen()
    const table = await screen.findByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Period', 'Sales', 'Orders'])
    expect(within(table).getAllByRole('row')).toHaveLength(8)
    await within(table).findByText('€700.00')

    // 1,200.00 in 7 days
    expect(table.querySelector('caption')?.textContent).toBe(
      'Sales over time. Average €171.43 per day',
    )

    const chart = screen.getByRole('group', { name: 'Sales over time' })
    // From the last column to the one with 700.00
    fireEvent.keyDown(chart, { key: 'ArrowLeft' })
    fireEvent.keyDown(chart, { key: 'ArrowLeft' })
    expect(screen.getAllByText('€700.00')).toHaveLength(2)
    expect(screen.getByText('4 orders')).toBeTruthy()
    fireEvent.keyDown(chart, { key: 'Escape' })
    expect(screen.queryByText('4 orders')).toBeNull()
  })

  it('keeps the point that a finger chose until a tap somewhere else', async () => {
    renderScreen()
    const chart = await screen.findByRole('group', { name: 'Sales over time' })
    const svg = chart.querySelector('svg')!
    // It draws once it knows its width, and only then a tap finds a point
    await waitFor(() => expect(svg.querySelector('path')).toBeTruthy())
    // The middle of the 7 days has no orders, and the third one has 4
    const tap = (type: string, target: Element) =>
      fireEvent(
        target,
        Object.assign(new MouseEvent(type, { bubbles: true, clientX: 290 }), {
          pointerType: 'touch',
        }),
      )
    tap('pointerdown', svg)
    // React listens for pointerout to tell when the pointer leaves
    tap('pointerout', svg)
    expect(screen.getByText('4 orders')).toBeTruthy()
    tap('pointerdown', document.body)
    expect(screen.queryByText('4 orders')).toBeNull()
  })

  it('leads to the best products and customers', async () => {
    renderScreen()
    const product = await screen.findByRole('link', { name: 'Tempo' })
    expect(product.getAttribute('href')).toBe('/products/5')
    expect(screen.getByText('12 pieces')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Mira Ilieva' }).getAttribute('href'),
    ).toBe('/customers/3')
  })

  it('leads each task to the list that it counts', async () => {
    renderScreen()
    const list = await screen.findByRole('region', { name: 'To do' })
    const refunds = await within(list).findByRole('link', {
      name: /To refund\s*3/,
    })
    expect(refunds.getAttribute('href')).toBe(
      '/orders?paymentStatus=refund_due',
    )
    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      '/orders?status=new',
      '/orders?status=processing',
      '/orders?status=packed',
      '/orders?paymentStatus=refund_due',
      '/products?lowStock=true',
    ])
  })

  it('links an accountant to no products', async () => {
    role = ROLES.ACCOUNTANT
    tasks.lowStock = null
    renderScreen()
    await screen.findByText('Tempo')
    expect(screen.queryByRole('link', { name: 'Tempo' })).toBeNull()
    await waitFor(() => expect(screen.queryByText('Low stock')).toBeNull())
    expect(screen.getByText('New orders')).toBeTruthy()
  })

  it('offers to try again after an error', async () => {
    const answer = api.get.getMockImplementation()!
    api.get.mockImplementation((path: string) =>
      path === '/dashboard/sales'
        ? Promise.reject(new ApiError('internal_error', 500))
        : answer(path),
    )
    renderScreen()
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The sales could not be loaded.',
    )
    api.get.mockImplementation(answer)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByText('Tempo')
  })
})
