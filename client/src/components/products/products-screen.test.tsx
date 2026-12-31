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
import { ProductsScreen } from './products-screen'
import type { ComponentProps } from 'react'
import type { Permission, Role } from '@/lib/roles'
import type * as ApiClient from '@/lib/api-client'
import type { Product } from '@/types/product'
import type { ProductsPageSearchType } from '@/types/search'

const api = vi.hoisted(() => ({ get: vi.fn(), delete: vi.fn() }))
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClient>()),
  apiClient: api,
}))

// The URL search, which the screen reads and changes through the router
const router = vi.hoisted(() => ({
  search: {},
  navigate: vi.fn(),
}))
vi.mock('@tanstack/react-router', () => ({
  // Written as the address it leads to
  Link: ({
    to,
    params,
    ...props
  }: ComponentProps<'a'> & {
    to: string
    params?: { productId: string }
  }) => (
    <a href={to.replace('$productId', params?.productId ?? '')} {...props} />
  ),
  useNavigate: () => router.navigate,
  useSearch: () => router.search,
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

let role: Role = ROLES.ADMINISTRATOR
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({
    hasPermission: (permission: Permission) => hasPermission(role, permission),
  }),
}))

const TEMPO: Product = {
  id: 1,
  name: 'Tempo running shoes',
  description: null,
  category: { id: 1, name: 'Shoes' },
  subcategories: [
    { id: 6, name: 'Running' },
    { id: 8, name: 'Trail running' },
  ],
  brand: { id: 2, name: 'Swiftmark' },
  audience: 'men',
  price: 12990,
  isActive: true,
  stock: 12,
  variants: [
    { id: 1, color: 'red', size: '42', sku: 'T-RED-42', stock: 12 },
    { id: 2, color: 'red', size: '43', sku: 'T-RED-43', stock: 0 },
    { id: 3, color: 'navy', size: '42', sku: 'T-NAVY-42', stock: 0 },
  ],
  images: [{ key: 'demo/a.svg', url: '/demo/a.svg', color: 'red' }],
  missingLanguages: [],
  createdAt: '2026-05-01T10:00:00.000Z',
  updatedAt: '2026-05-01T10:00:00.000Z',
}
const BAND: Product = {
  ...TEMPO,
  id: 2,
  name: 'Resistance band',
  category: { id: 4, name: 'Equipment' },
  subcategories: [],
  brand: { id: 10, name: 'Ironfern' },
  price: 890,
  isActive: false,
  stock: 0,
  variants: [{ id: 4, color: null, size: null, sku: 'BAND', stock: 0 }],
  images: [],
  missingLanguages: ['bg'],
}

let products: Array<Product>

beforeEach(async () => {
  vi.clearAllMocks()
  window.localStorage.clear()
  role = ROLES.ADMINISTRATOR
  router.search = {}
  products = [TEMPO, BAND]
  api.get.mockImplementation((path: string) => {
    const category = { id: 6, name: 'Running', parent: TEMPO.category }
    const brand = { id: 2, name: 'Swiftmark', url: null, description: null }
    const answers: Record<string, unknown> = {
      '/products': { data: products, total: products.length },
      '/categories': { data: [category], total: 1 },
      '/categories/6': { category },
      '/brands': { data: [brand], total: 1 },
      '/brands/2': { brand },
      '/settings/currency': { currency: 'EUR' },
    }
    return path in answers
      ? Promise.resolve({ data: answers[path] })
      : Promise.reject(new ApiError('not_found', 404))
  })
  api.delete.mockResolvedValue({})
  await i18n.changeLanguage('en')
})

const renderScreen = async (search: ProductsPageSearchType = {}) => {
  router.search = search
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <ProductsScreen />
    </QueryClientProvider>,
  )
  await screen.findByRole('table')
}

const rowOf = (name: string) => {
  const row = screen.getByText(name).closest('tr')
  if (!row) throw new Error(`No row for ${name}`)
  return within(row)
}

// The button that opens the panel, whose name ends with their number
const openFilters = async () => {
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  return within(await screen.findByRole('dialog', { name: 'Filters' }))
}

const productRequests = () =>
  api.get.mock.calls.filter(([path]) => path === '/products')

describe('ProductsScreen', () => {
  it('shows the price in euros, the category and the status', async () => {
    await renderScreen()
    const tempo = rowOf(TEMPO.name)
    expect(tempo.getByText('€129.90')).toBeTruthy()
    // Only the main category
    expect(tempo.getByText('Shoes')).toBeTruthy()
    expect(tempo.queryByText(/Trail running/)).toBeNull()
    expect(tempo.getByText('Active')).toBeTruthy()

    const band = rowOf(BAND.name)
    expect(band.getByText('€8.90')).toBeTruthy()
    expect(band.getByText('Inactive')).toBeTruthy()
    expect(band.getByText('Sold out')).toBeTruthy()
  })

  it('shows the shared part of the SKUs, and the whole list on a click', async () => {
    await renderScreen()
    const headers = screen
      .getAllByRole('columnheader')
      .map((header) => header.textContent)
    // The brand, the audience and the dates are hidden at first
    expect(headers.slice(0, 7)).toEqual([
      'ID',
      'Product',
      'Category',
      'SKU',
      'Price',
      'Stock',
      'Status',
    ])
    const trigger = rowOf(TEMPO.name).getByRole('button', {
      name: /show the skus/i,
    })
    expect(trigger.firstChild?.textContent).toBe('T')
    fireEvent.click(trigger)
    const list = await screen.findByRole('list', {
      name: 'SKU by color and size',
    })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['T-RED-42', 'T-RED-43', 'T-NAVY-42'])

    // A single variant has only its own
    const band = rowOf(BAND.name)
    expect(band.getByText('BAND')).toBeTruthy()
    expect(band.queryByRole('button', { name: /show the skus/i })).toBeNull()
  })

  it('has the other columns in their places once they are chosen', async () => {
    window.localStorage.setItem('tableColumns', '{"products-2":[]}')
    await renderScreen()
    expect(
      screen
        .getAllByRole('columnheader')
        .slice(0, 11)
        .map((header) => header.textContent),
    ).toEqual([
      'ID',
      'Product',
      'Category',
      'Brand',
      'SKU',
      'For',
      'Price',
      'Stock',
      'Status',
      'Created at',
      'Updated at',
    ])
    expect(rowOf(TEMPO.name).getByText('Swiftmark')).toBeTruthy()
  })

  it('lists the colors and sizes on a click, and marks the ones that are sold out', async () => {
    await renderScreen()
    fireEvent.click(
      rowOf(TEMPO.name).getByRole('button', { name: /show the variants/i }),
    )
    const popup = (await screen.findByText('Colors and sizes')).parentElement!
    expect(
      within(popup)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Red', 'Navy (Sold out)', '42', '43 (Sold out)'])
    // It comes in no colors and no sizes
    expect(rowOf(BAND.name).getByText('No variants')).toBeTruthy()
    expect(
      rowOf(BAND.name).queryByRole('button', { name: /show the variants/i }),
    ).toBeNull()
  })

  it('opens the stock by color and size', async () => {
    await renderScreen()
    fireEvent.click(
      rowOf(TEMPO.name).getByRole('button', { name: /show the stock/i }),
    )
    const table = await screen.findByRole('table', {
      name: 'Stock by color and size',
    })
    const rows = within(table)
      .getAllByRole('row')
      .map((row) => Array.from(row.children, (cell) => cell.textContent))
    expect(rows).toEqual([
      ['Color', '42', '43'],
      ['Red', '12', '0'],
      // Navy is not made in 43
      ['Navy', '0', '–'],
    ])
    // Nothing more to show for a single variant
    expect(
      rowOf(BAND.name).queryByRole('button', { name: /show the stock/i }),
    ).toBeNull()
  })

  it('sends the filters of the URL, and asks for the names in the language', async () => {
    await renderScreen({
      q: 'tempo',
      categoryId: 6,
      brandId: 2,
      audience: 'men',
      color: 'red',
      inStock: false,
      minPrice: 2000,
      maxPrice: 9000,
      _page: 2,
      _sort: 'price',
      _order: 'desc',
    })
    expect(productRequests()[0][1]).toEqual({
      params: {
        q: 'tempo',
        categoryId: 6,
        brandId: 2,
        audience: 'men',
        color: 'red',
        inStock: false,
        minPrice: 2000,
        maxPrice: 9000,
        page: 2,
        limit: undefined,
        sort: 'price',
        order: 'desc',
        lang: 'en',
      },
    })
    // The button counts the filters, without the search
    expect(screen.getByRole('button', { name: /^Filters/ }).textContent).toBe(
      'Filters7',
    )

    // The URL holds only the ids
    const panel = await openFilters()
    const input = (name: string) =>
      panel.getByRole<HTMLInputElement>('combobox', { name })
    await waitFor(() => {
      expect(input('Category').value).toBe('Shoes › Running')
      expect(input('Brand').value).toBe('Swiftmark')
    })
    for (const [name, choice] of [
      ['For', 'Men'],
      ['Stock', 'Sold out'],
      ['Color', 'Red'],
    ]) {
      expect(panel.getByRole('combobox', { name }).textContent).toBe(choice)
    }
    expect(panel.getByRole('group', { name: 'Price' }).textContent).toContain(
      '€20.00 – €90.00',
    )
  })

  it('puts a chosen brand and color in the URL, from the first page', async () => {
    await renderScreen({ _page: 3, audience: 'men' })
    const panel = await openFilters()
    fireEvent.click(
      within(
        panel
          .getByRole('combobox', { name: 'Brand' })
          .closest<HTMLElement>('[data-slot="combobox-input-group"]')!,
      ).getByRole('button'),
    )
    fireEvent.click(await screen.findByRole('option', { name: 'Swiftmark' }))
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/products',
      search: { _page: 1, audience: 'men', brandId: 2 },
    })

    // Only a choice from the list that the click opened
    const choose = async (name: string, choice: string) => {
      fireEvent.click(panel.getByRole('combobox', { name }))
      const option = await screen.findByRole('option', { name: choice })
      fireEvent.pointerDown(option)
      fireEvent.click(option)
    }
    await choose('Color', 'Navy')
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/products',
      search: { _page: 1, audience: 'men', color: 'navy' },
    })

    // One dropdown, with a filter of its own for each choice
    await choose('Stock', 'Low (up to 15)')
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/products',
      search: { _page: 1, audience: 'men', lowStock: true },
    })

    // The first choice removes the filter
    await choose('For', 'All')
    expect(router.navigate).toHaveBeenLastCalledWith({
      to: '/products',
      search: { _page: 1, audience: undefined },
    })
  })

  it('clears every filter at once, and keeps the search and the sorting', async () => {
    await renderScreen({ q: 'x', inStock: false, _sort: 'price', _page: 2 })
    const panel = await openFilters()
    fireEvent.click(panel.getByRole('button', { name: 'Clear filters' }))
    const search = router.navigate.mock.lastCall?.[0].search
    // An undefined value leaves the URL
    expect(JSON.parse(JSON.stringify(search))).toEqual({
      q: 'x',
      _sort: 'price',
      _page: 1,
    })
  })

  it('closes the panel on Escape in a field, and keeps the filter', async () => {
    await renderScreen({ brandId: 2 })
    const panel = await openFilters()
    const brand = panel.getByRole<HTMLInputElement>('combobox', {
      name: 'Brand',
    })
    await waitFor(() => expect(brand.value).toBe('Swiftmark'))
    brand.focus()
    fireEvent.keyDown(brand, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('deletes a product after a confirmation', async () => {
    await renderScreen()
    fireEvent.click(
      screen.getByRole('button', { name: `Actions for ${TEMPO.name}` }),
    )
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByText(TEMPO.name)).toBeTruthy()
    expect(api.delete).not.toHaveBeenCalled()

    products = [BAND]
    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText(TEMPO.name)).toBeNull())
    expect(api.delete).toHaveBeenCalledWith('/products/1')
    expect(toast.success).toHaveBeenCalled()
  })

  it('goes back a page after deleting the last product of one', async () => {
    products = [BAND]
    await renderScreen({ _page: 2 })
    fireEvent.click(
      screen.getByRole('button', { name: `Actions for ${BAND.name}` }),
    )
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Delete',
      }),
    )
    await waitFor(() =>
      expect(router.navigate).toHaveBeenCalledWith({
        to: '/products',
        search: { _page: 1 },
      }),
    )
  })

  it('leads to the form, to create a product and to edit one', async () => {
    await renderScreen()
    expect(
      screen
        .getByRole('button', { name: 'Create product' })
        .getAttribute('href'),
    ).toBe('/products/create')
    expect(
      screen.getByRole('link', { name: TEMPO.name }).getAttribute('href'),
    ).toBe('/products/1')
    fireEvent.click(
      screen.getByRole('button', { name: `Actions for ${TEMPO.name}` }),
    )
    const edit = await screen.findByRole('menuitem', { name: 'Edit' })
    expect(edit.getAttribute('href')).toBe('/products/1')
  })

  it('has no actions for a role that may not change products', async () => {
    role = ROLES.ACCOUNTANT
    await renderScreen()
    expect(screen.queryByRole('button', { name: 'Create product' })).toBeNull()
    expect(screen.queryByRole('button', { name: /actions for/i })).toBeNull()
    expect(screen.queryByRole('link', { name: TEMPO.name })).toBeNull()
  })
})
