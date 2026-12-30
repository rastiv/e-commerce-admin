import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { currencyQueryOptions, settingsQueryOptions } from '@/api/settings'
import { shippingMethodsQueryOptions } from '@/api/shipping-methods'
import i18n from '@/lib/i18n'
import { ROLES, hasPermission } from '@/lib/roles'
import { PaymentsScreen } from './payments-screen'
import { ShippingScreen } from './shipping-screen'
import { TaxesScreen } from './taxes-screen'
import type { ReactNode } from 'react'
import type { Permission, Role } from '@/lib/roles'
import type { ShopSettings } from '@/types/settings'
import type { ShippingMethod } from '@/types/shipping-method'

const api = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}))
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  apiClient: api,
}))
vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ pathname: '/settings' }),
  useRouter: () => ({}),
}))

let role: Role
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({
    hasPermission: (permission: Permission) => hasPermission(role, permission),
  }),
}))

const IBAN = 'BG80BNBG96611020345678'
const SETTINGS: ShopSettings = {
  shopName: 'Shopdesk Sport',
  email: '',
  phone: '',
  address: '',
  currency: 'EUR',
  vatRate: 2000,
  vatNumber: '',
  cashOnDeliveryActive: true,
  cashOnDeliveryFee: 150,
  bankTransferActive: false,
  bankHolder: '',
  iban: '',
  cardActive: false,
  returnDays: 15,
  updatedAt: '2026-01-05T08:00:00.000Z',
}
const method = (id: number, name: string, more = {}): ShippingMethod => ({
  id,
  name,
  description: null,
  price: 590,
  freeFrom: null,
  isActive: true,
  translations: { en: { name, description: null } },
  createdAt: '2026-01-05T08:00:00.000Z',
  updatedAt: '2026-01-05T08:00:00.000Z',
  ...more,
})
const METHODS = [
  method(1, 'Office', { freeFrom: 10000 }),
  method(2, 'Pickup', { price: 0 }),
  method(3, 'Express', { isActive: false }),
]
const language = (code: string, isDefault: boolean) => ({
  code,
  name: code,
  isDefault,
  isActive: true,
  position: 0,
  translationCount: 0,
})

beforeEach(async () => {
  vi.clearAllMocks()
  role = ROLES.ADMINISTRATOR
  api.patch.mockImplementation((_path: string, body: object) =>
    Promise.resolve({ data: { settings: { ...SETTINGS, ...body } } }),
  )
  api.post.mockResolvedValue({ data: {} })
  api.put.mockResolvedValue({ data: undefined })
  api.get.mockResolvedValue({ data: { data: METHODS } })
  await i18n.changeLanguage('en')
})

const show = (page: ReactNode) => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  })
  client.setQueryData(settingsQueryOptions().queryKey, SETTINGS)
  client.setQueryData(currencyQueryOptions().queryKey, 'EUR')
  client.setQueryData(shippingMethodsQueryOptions('en').queryKey, METHODS)
  client.setQueryData(
    ['languages'],
    [language('en', true), language('bg', false)],
  )
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>)
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const save = () => fireEvent.click(screen.getAllByText('Save')[0])

describe('TaxesScreen', () => {
  it('shows what the rate means and saves it in hundredths of a percent', async () => {
    show(<TaxesScreen />)
    expect(screen.getByText('€100.00 includes €16.67 VAT')).toBeTruthy()
    type('VAT (%)', '9,5')
    expect(screen.getByText('€100.00 includes €8.68 VAT')).toBeTruthy()
    save()
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/settings', {
        vatRate: 950,
        vatNumber: '',
      }),
    )
  })

  it('refuses a rate over 50%', async () => {
    show(<TaxesScreen />)
    type('VAT (%)', '51')
    save()
    expect(await screen.findByText(/from 0 to 50/)).toBeTruthy()
    expect(api.patch).not.toHaveBeenCalled()
  })
})

describe('PaymentsScreen', () => {
  const toggle = (index: number) =>
    fireEvent.click(screen.getAllByRole('switch')[index])

  it('asks for the account when bank transfers go on', async () => {
    show(<PaymentsScreen />)
    expect(screen.queryByLabelText('IBAN')).toBeNull()
    toggle(1)
    type('IBAN', 'BG81 BNBG 9661 1020 3456 78')
    save()
    expect(await screen.findByText('Invalid IBAN')).toBeTruthy()
    expect(screen.getByText('This field is required')).toBeTruthy()

    type('IBAN', 'bg80 BNBG 9661 1020 3456 78')
    type('Account holder', 'Shop')
    save()
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/settings',
        expect.objectContaining({
          bankTransferActive: true,
          bankHolder: 'Shop',
          iban: IBAN,
        }),
      ),
    )
  })

  it('warns when no method is on, and keeps the fee of one that goes off', async () => {
    show(<PaymentsScreen />)
    expect(screen.queryByRole('status')).toBeNull()
    toggle(0)
    expect(screen.getByRole('status')).toBeTruthy()
    save()
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/settings', {
        cashOnDeliveryActive: false,
        bankTransferActive: false,
        cardActive: false,
      }),
    )
  })
})

describe('ShippingScreen', () => {
  const rows = () =>
    screen.getAllByRole('listitem').map((row) => row.textContent)
  const openMenu = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name: `Actions for ${name}` }))

  it('lists the methods with their prices', () => {
    show(<ShippingScreen />)
    expect(rows()).toEqual([
      expect.stringMatching(/^Office€5.90Free from €100.00/),
      expect.stringMatching(/^PickupFree/),
      expect.stringMatching(/^ExpressInactive€5.90/),
    ])
  })

  it('moves a method with its menu and saves the whole order', async () => {
    show(<ShippingScreen />)
    openMenu('Office')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Down' }))
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/shipping-methods/order', {
        ids: [2, 1, 3],
      }),
    )
  })

  it('adds a method, which needs a name in the default language', async () => {
    show(<ShippingScreen />)
    fireEvent.click(screen.getByRole('button', { name: 'Add method' }))
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('Price (EUR)'), {
      target: { value: '4,5' },
    })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await dialog.findByText('This field is required')).toBeTruthy()
    expect(api.post).not.toHaveBeenCalled()

    fireEvent.change(dialog.getAllByLabelText('Name')[0], {
      target: { value: 'Locker' },
    })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/shipping-methods', {
        price: 450,
        freeFrom: null,
        translations: { en: { name: 'Locker', description: null } },
      }),
    )
  })

  it('is read only for the manager', () => {
    role = ROLES.MANAGER
    show(<ShippingScreen />)
    expect(screen.queryAllByRole('button')).toEqual([])
  })
})
