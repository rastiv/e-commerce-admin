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
import { CustomerScreen } from './customer-screen'
import { CustomersScreen } from './customers-screen'
import type { ComponentProps, ReactNode } from 'react'
import type { Permission, Role } from '@/lib/roles'
import type * as ApiClient from '@/lib/api-client'
import type { CustomerAddress, CustomerWithAddresses } from '@/types/customers'
import type { CustomersPageSearchType } from '@/types/search'

const api = vi.hoisted(() => ({
  get: vi.fn(),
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
  useParams: () => ({ customerId: '3' }),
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

const HOME: CustomerAddress = {
  id: 11,
  firstName: 'Mira',
  lastName: 'Ilieva',
  phone: null,
  country: 'BG',
  city: 'Sofia',
  postalCode: '1000',
  address: '1 Test Street',
  isDefault: true,
}
const OFFICE: CustomerAddress = {
  ...HOME,
  id: 12,
  city: 'Plovdiv',
  postalCode: '4000',
  isDefault: false,
}
const VIP: CustomerWithAddresses = {
  id: 3,
  firstName: 'Mira',
  lastName: 'Ilieva',
  email: 'mira@example.com',
  phone: '',
  gender: 'female',
  birthDate: '1990-05-04',
  isActive: true,
  registeredAt: '2026-02-01T10:00:00.000Z',
  marketingConsentAt: '2026-03-01T10:00:00.000Z',
  country: 'BG',
  city: 'Sofia',
  segment: 'vip',
  orderCount: 6,
  spent: 123450,
  averageOrder: 20575,
  lastOrderAt: '2026-12-20T10:00:00.000Z',
  createdAt: '2026-02-01T10:00:00.000Z',
  updatedAt: '2026-02-01T10:00:00.000Z',
  addresses: [HOME, OFFICE],
}
const GUEST: CustomerWithAddresses = {
  ...VIP,
  id: 4,
  firstName: 'Jonas',
  lastName: 'Weber',
  registeredAt: null,
  marketingConsentAt: null,
  segment: 'no_orders',
  orderCount: 0,
  spent: 0,
  averageOrder: 0,
  lastOrderAt: null,
  addresses: [],
}

const orderOf = (id: number) => ({
  id,
  status: 'delivered',
  isCompleted: true,
  total: 5000,
  returnedTotal: 0,
  currency: 'EUR',
  discountCode: null,
  createdAt: '2026-12-20T10:00:00.000Z',
})

const ordersOf = (count: number) =>
  Array.from({ length: count }, (_, i) => orderOf(i + 1))

let customers: Array<CustomerWithAddresses>
let customer: CustomerWithAddresses
let orders: Array<ReturnType<typeof orderOf>>

beforeEach(async () => {
  vi.clearAllMocks()
  localStorage.clear()
  role = ROLES.ADMINISTRATOR
  customers = [VIP, GUEST]
  customer = VIP
  orders = ordersOf(7)
  api.get.mockImplementation(
    (path: string, options?: { params: { page?: number } }) => {
      const page = options?.params.page ?? 1
      const answers: Record<string, unknown> = {
        '/customers': { data: customers, total: customers.length },
        '/customers/3': { customer },
        '/settings/currency': { currency: 'EUR' },
        '/orders': {
          data: orders.slice((page - 1) * 5, page * 5),
          total: orders.length,
        },
      }
      return path in answers
        ? Promise.resolve({ data: answers[path] })
        : Promise.reject(new ApiError('not_found', 404))
    },
  )
  // Answers with the changed customer, as the API does
  api.patch.mockImplementation((_path: string, body: object) => {
    customer = { ...customer, ...body }
    if ('marketingConsent' in body) customer.marketingConsentAt = null
    return Promise.resolve({ data: { customer } })
  })
  api.delete.mockResolvedValue({})
  await i18n.changeLanguage('en')
})

const renderWith = (children: ReactNode) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <Suspense>{children}</Suspense>
    </QueryClientProvider>,
  )
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }))
const pick = async (name: string) =>
  fireEvent.click(await screen.findByRole('menuitem', { name }))
const dialog = async () => within(await screen.findByRole('dialog'))
const noDialog = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

// Base UI ignores a click on an option that had no pointerdown
const choose = async (select: HTMLElement, name: string) => {
  fireEvent.click(select)
  const option = await screen.findByRole('option', { name })
  fireEvent.pointerDown(option, { pointerType: 'mouse' })
  fireEvent.click(option)
}

describe('CustomersScreen', () => {
  const renderList = async (search: CustomersPageSearchType = {}) => {
    router.search = search
    renderWith(<CustomersScreen />)
    await screen.findByRole('table')
  }

  it('shows the type, the segment, the figures and the consent', async () => {
    await renderList()
    const row = (name: string) =>
      within(screen.getByRole('link', { name }).closest('tr')!)
    const vip = row('Mira Ilieva')
    for (const text of ['Registered', 'VIP', '6', '20 Dec 2026', 'Agreed']) {
      expect(vip.getByText(text)).toBeTruthy()
    }
    expect(await vip.findByText('€1,234.50')).toBeTruthy()
    const guest = row('Jonas Weber')
    for (const text of ['Guest', 'No orders', 'Not agreed']) {
      expect(guest.getByText(text)).toBeTruthy()
    }
  })

  it('asks the API for the filters in the URL, the newest first', async () => {
    await renderList({ segment: 'lapsed', marketingConsent: false })
    expect(api.get).toHaveBeenCalledWith('/customers', {
      params: expect.objectContaining({
        sort: 'createdAt',
        order: 'desc',
        segment: 'lapsed',
        marketingConsent: false,
      }),
    })
  })

  it('puts the chosen filters in the URL, from the first page', async () => {
    await renderList({ _page: 3 })
    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    const panel = await dialog()
    const expectSearch = (search: object) =>
      expect(router.navigate).toHaveBeenLastCalledWith({
        to: '/customers',
        search: { _page: 1, ...search },
      })
    await choose(panel.getByRole('combobox', { name: 'Type' }), 'Guest')
    expectSearch({ type: 'guest' })
    await choose(panel.getByRole('combobox', { name: 'Gender' }), 'Female')
    expectSearch({ gender: 'female' })
    await choose(
      panel.getByRole('combobox', { name: 'Advertising' }),
      'Not agreed',
    )
    expectSearch({ marketingConsent: false })
    expect(panel.getByRole('button', { name: 'Show 2 customers' })).toBeTruthy()
  })

  it('deletes a customer without orders after a confirmation', async () => {
    await renderList()
    click('Actions for Jonas Weber')
    await pick('Delete')
    customers = [VIP]
    fireEvent.click((await dialog()).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText('Jonas Weber')).toBeNull())
    expect(api.delete).toHaveBeenCalledWith('/customers/4')
  })

  it('says why a customer with orders cannot be deleted', async () => {
    await renderList()
    click('Actions for Mira Ilieva')
    await pick('Delete')
    const reason = await dialog()
    expect(reason.getByText(/has orders/)).toBeTruthy()
    fireEvent.click(reason.getByRole('button', { name: 'OK' }))
    await noDialog()
    expect(api.delete).not.toHaveBeenCalled()
  })

  it('is read only for an accountant', async () => {
    role = ROLES.ACCOUNTANT
    await renderList()
    expect(screen.queryByRole('link', { name: 'Create customer' })).toBeNull()
    click('Actions for Mira Ilieva')
    await screen.findByRole('menuitem', { name: 'View' })
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBeNull()
  })
})

describe('CustomerScreen', () => {
  const renderPage = async (shown: CustomerWithAddresses = VIP) => {
    customer = shown
    renderWith(<CustomerScreen />)
    await screen.findByRole('heading', { level: 3 })
  }
  const menuOf = async (city: string, item: string) => {
    click(`Actions for the address in ${city}`)
    await pick(item)
  }

  it('shows the figures and loads the orders a few at a time', async () => {
    await renderPage()
    expect(await screen.findByText('€1,234.50')).toBeTruthy()
    expect(screen.getByText('€205.75')).toBeTruthy()
    expect(screen.getByText(/Has spent €1,000.00 or more/)).toBeTruthy()

    const list = within(await screen.findByRole('list', { name: 'Orders' }))
    expect(list.getAllByRole('listitem')).toHaveLength(5)
    click('Show 2 more')
    await waitFor(() => expect(list.getAllByRole('listitem')).toHaveLength(7))
    expect(
      list.getByRole('link', { name: 'Order 7' }).getAttribute('href'),
    ).toBe('/orders/7')
  })

  it('shows what the customer keeps of an order', async () => {
    orders = [
      { ...orderOf(1), status: 'partially_returned', returnedTotal: 1500 },
      { ...orderOf(2), status: 'cancelled', isCompleted: false },
    ]
    await renderPage()
    const list = within(await screen.findByRole('list', { name: 'Orders' }))
    const [returned, cancelled] = list.getAllByRole('listitem')
    expect(within(returned).getByText('€35.00')).toBeTruthy()
    expect(within(returned).getByText('€50.00').tagName).toBe('S')
    // It does not count at all
    expect(within(cancelled).getByText('€0.00')).toBeTruthy()
    expect(within(cancelled).getByText('€50.00').tagName).toBe('S')
  })

  it('needs a country for a new address', async () => {
    await renderPage()
    click('Add address')
    const form = await dialog()
    // For the customer, unless another name is typed
    expect(form.getByLabelText<HTMLInputElement>('First name').value).toBe(
      'Mira',
    )
    fireEvent.change(form.getByLabelText('City'), {
      target: { value: 'Varna' },
    })
    fireEvent.click(form.getByRole('button', { name: 'Save' }))
    expect(await form.findByText('Select a country')).toBeTruthy()
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('changes an address and sends the others with it', async () => {
    await renderPage()
    await menuOf('Plovdiv', 'Edit')
    const form = await dialog()
    fireEvent.change(form.getByLabelText('City'), { target: { value: 'Ruse' } })
    fireEvent.click(form.getByRole('button', { name: 'Save' }))
    await noDialog()
    expect(api.patch).toHaveBeenCalledWith('/customers/3', {
      addresses: [HOME, { ...OFFICE, city: 'Ruse' }],
    })
    expect(screen.getByText(/^4000 Ruse/)).toBeTruthy()
  })

  it('makes another address the default one', async () => {
    await renderPage()
    await menuOf('Plovdiv', 'Make default')
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/customers/3', {
        addresses: [
          { ...HOME, isDefault: false },
          { ...OFFICE, isDefault: true },
        ],
      }),
    )
  })

  it('makes the next address the default one when that is deleted', async () => {
    await renderPage()
    await menuOf('Sofia', 'Delete')
    fireEvent.click((await dialog()).getByRole('button', { name: 'Delete' }))
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/customers/3', {
        addresses: [{ ...OFFICE, isDefault: true }],
      }),
    )
  })

  it('keeps the form open when the API refuses a change', async () => {
    await renderPage()
    click('Edit')
    const form = await dialog()
    api.patch.mockRejectedValueOnce(new ApiError('email_taken', 409))
    fireEvent.change(form.getByLabelText('Email'), {
      target: { value: 'taken@example.com' },
    })
    fireEvent.click(form.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.click(form.getByRole('button', { name: 'Save' }))
    await noDialog()
    // No addresses, which stay as they are
    expect(api.patch).toHaveBeenLastCalledWith('/customers/3', {
      email: 'taken@example.com',
      firstName: 'Mira',
      lastName: 'Ilieva',
      phone: '',
      gender: 'female',
      birthDate: '1990-05-04',
      isActive: true,
    })
    // The name in the breadcrumbs
    expect(router.invalidate).toHaveBeenCalled()
  })

  it('takes the consent back only after a confirmation', async () => {
    await renderPage()
    click('Withdraw consent')
    const confirm = await dialog()
    expect(api.patch).not.toHaveBeenCalled()
    fireEvent.click(confirm.getByRole('button', { name: 'Withdraw' }))
    expect(await screen.findByText(/^Has not agreed/)).toBeTruthy()
    expect(api.patch).toHaveBeenCalledWith('/customers/3', {
      marketingConsent: false,
    })
    expect(
      screen.queryByRole('button', { name: 'Withdraw consent' }),
    ).toBeNull()
  })

  it('has no addresses to change for a guest', async () => {
    await renderPage({ ...GUEST, id: 3 })
    expect(screen.getByText(/^A guest has no saved addresses/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Add address' })).toBeNull()
  })

  it('offers to delete only a customer without any order', async () => {
    // Only cancelled ones, which the figures leave out
    orders = ordersOf(1)
    await renderPage({ ...GUEST, id: 3 })
    await screen.findByRole('list', { name: 'Orders' })
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('goes back to the same list after a delete', async () => {
    orders = []
    rememberList('/customers', { segment: 'no_orders' })
    await renderPage({ ...GUEST, id: 3 })
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    fireEvent.click((await dialog()).getByRole('button', { name: 'Delete' }))
    await waitFor(() =>
      expect(router.navigate).toHaveBeenCalledWith({
        to: '/customers',
        search: { segment: 'no_orders' },
      }),
    )
  })

  it('is read only for a role that may not edit', async () => {
    role = ROLES.MODERATOR
    await renderPage()
    await screen.findByRole('list', { name: 'Orders' })
    expect(
      screen.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['Go back', 'Show 2 more'])
  })
})
