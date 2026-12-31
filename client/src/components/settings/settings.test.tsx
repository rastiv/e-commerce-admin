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
import i18n from '@/lib/i18n'
import { PERMISSIONS, ROLES, hasPermission } from '@/lib/roles'
import { GeneralScreen } from './general-screen'
import { PERMISSION_GROUPS } from './permission-groups'
import { RolesScreen } from './roles-screen'
import { settingsPagesFor } from './use-settings-pages'
import type { Permission, Role } from '@/lib/roles'
import type { ShopSettings } from '@/types/settings'

const api = vi.hoisted(() => ({ patch: vi.fn(), get: vi.fn() }))
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  apiClient: api,
}))
vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ pathname: '/settings/general' }),
  useRouter: () => ({}),
}))

let role: Role
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({
    hasPermission: (permission: Permission) => hasPermission(role, permission),
  }),
}))

const SETTINGS: ShopSettings = {
  shopName: 'Shopdesk Sport',
  email: 'hello@example.com',
  phone: '',
  address: '',
  currency: 'EUR',
  vatRate: 2000,
  vatNumber: '',
  cashOnDeliveryActive: true,
  cashOnDeliveryFee: 0,
  bankTransferActive: false,
  bankHolder: '',
  iban: '',
  cardActive: false,
  returnDays: 15,
  updatedAt: '2026-01-05T08:00:00.000Z',
}

beforeEach(async () => {
  vi.clearAllMocks()
  role = ROLES.ADMINISTRATOR
  api.patch.mockImplementation((_path: string, body: object) =>
    Promise.resolve({ data: { settings: { ...SETTINGS, ...body } } }),
  )
  await i18n.changeLanguage('en')
})

const renderGeneral = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  })
  client.setQueryData(settingsQueryOptions().queryKey, SETTINGS)
  client.setQueryData(currencyQueryOptions().queryKey, 'EUR')
  render(
    <QueryClientProvider client={client}>
      <GeneralScreen />
    </QueryClientProvider>,
  )
  return client
}

const save = () => fireEvent.click(screen.getAllByText('Save')[0])

const pickCurrency = async (name: RegExp) => {
  fireEvent.click(screen.getByRole('combobox', { name: 'Currency' }))
  const option = await screen.findByRole('option', { name })
  fireEvent.pointerDown(option)
  fireEvent.click(option)
}

describe('GeneralScreen', () => {
  it('saves a changed name without a question', async () => {
    renderGeneral()
    fireEvent.change(screen.getByLabelText('Shop name'), {
      target: { value: 'My shop' },
    })
    save()
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/settings',
        expect.objectContaining({ shopName: 'My shop', currency: 'EUR' }),
      ),
    )
  })

  it('asks before it changes the currency, then shows it everywhere', async () => {
    const client = renderGeneral()
    await pickCurrency(/USD/)
    save()
    let dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.patch).not.toHaveBeenCalled()

    save()
    dialog = await screen.findByRole('dialog')
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Change currency' }),
    )
    await waitFor(() =>
      expect(client.getQueryData(currencyQueryOptions().queryKey)).toBe('USD'),
    )
  })

  it('saves the days for a return as a number, from 1 to 365', async () => {
    renderGeneral()
    const days = screen.getByLabelText('Days to return an order')
    fireEvent.change(days, { target: { value: '0' } })
    save()
    expect(await screen.findByText(/from 1 to 365/)).toBeTruthy()
    expect(api.patch).not.toHaveBeenCalled()
    fireEvent.change(days, { target: { value: '30' } })
    save()
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/settings',
        expect.objectContaining({ returnDays: 30 }),
      ),
    )
  })

  it('refuses a wrong email', async () => {
    renderGeneral()
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'shop' },
    })
    save()
    expect(await screen.findByText('Invalid email address')).toBeTruthy()
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('is read only for the manager', () => {
    role = ROLES.MANAGER
    renderGeneral()
    expect(screen.getByLabelText<HTMLInputElement>('Shop name').disabled).toBe(
      true,
    )
    expect(screen.queryByText('Save')).toBeNull()
  })
})

describe('the settings menu', () => {
  it('has the pages that each role may open', () => {
    const pages = (of: Role) =>
      settingsPagesFor((permission) => hasPermission(of, permission)).map(
        ({ to }) => to.replace('/settings/', ''),
      )
    expect(pages(ROLES.ADMINISTRATOR)).toEqual([
      'general',
      'languages',
      'taxes',
      'payments',
      'shipping',
      'roles',
    ])
    expect(pages(ROLES.MANAGER)).toEqual([
      'general',
      'languages',
      'taxes',
      'payments',
      'shipping',
      'roles',
    ])
    expect(pages(ROLES.MODERATOR)).toEqual(['languages'])
    expect(pages(ROLES.ACCOUNTANT)).toEqual([
      'general',
      'taxes',
      'payments',
      'shipping',
      'roles',
    ])
  })
})

describe('RolesScreen', () => {
  it('has a place for every permission, once', () => {
    const shown = PERMISSION_GROUPS.flatMap(({ permissions }) =>
      Object.values(permissions),
    )
    expect(shown.sort()).toEqual(Object.values(PERMISSIONS).sort())
  })

  it('shows what each role may do', () => {
    render(<RolesScreen />)
    const row = screen.getByRole('row', { name: /^Users/ })
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['View, Add, Edit, Delete', 'View', 'None', 'None'])
  })
})
