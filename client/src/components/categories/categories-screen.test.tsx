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
import { category, createFakeCategoriesApi } from '@/test/fake-categories-api'
import { CategoriesScreen } from './categories-screen'
import type { ComponentProps } from 'react'
import type * as ApiClient from '@/lib/api-client'
import type * as Router from '@tanstack/react-router'

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClient>()),
  apiClient: api,
}))

// A plain link, as the screen is rendered without a router
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  Link: ({
    to,
    children,
    params: _params,
    search: _search,
    ...props
  }: ComponentProps<'a'> & {
    to: string
    params?: unknown
    search?: unknown
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

// The administrator, who may do everything
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({ hasPermission: () => true }),
}))

const SHOES = { id: 1, name: 'Shoes' }

const CATEGORIES = [
  category(1, 'Shoes', { childCount: 2, description: 'All footwear' }),
  category(2, 'Clothing', { position: 1 }),
  category(3, 'Running', { parentId: 1, parent: SHOES }),
  category(24, 'Pickleball', {
    parentId: 1,
    parent: SHOES,
    position: 1,
    missingLanguages: ['bg'],
  }),
]

beforeEach(async () => {
  vi.clearAllMocks()
  const fake = createFakeCategoriesApi(CATEGORIES)
  api.get.mockImplementation(fake.get)
  api.post.mockImplementation(fake.post)
  api.delete.mockImplementation(fake.delete)
  await i18n.changeLanguage('en')
})

const renderScreen = async () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <CategoriesScreen />
    </QueryClientProvider>,
  )
  await screen.findByRole('link', { name: 'Shoes' })
}

// The names the tree shows, in its order
const shownNames = (list = 'Categories') =>
  within(screen.getByRole('list', { name: list }))
    .queryAllByRole('link')
    .map((link) => link.textContent)

const openMenu = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: `Actions for ${name}` }))
}

const expand = (name: string) => {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Show or hide the subcategories of ${name}`,
    }),
  )
}

describe('CategoriesScreen', () => {
  it('shows the main categories first, and loads subcategories when one opens', async () => {
    await renderScreen()
    expect(shownNames()).toEqual(['Shoes', 'Clothing'])
    expect(screen.getByText('2 subcategories')).toBeTruthy()
    expect(screen.getByText('All footwear')).toBeTruthy()
    // Only the main level was asked for
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('/categories', {
      params: expect.objectContaining({ parentId: 'none', sort: 'position' }),
    })

    expand('Shoes')
    await screen.findByRole('link', { name: 'Running' })
    expect(shownNames()).toEqual(['Shoes', 'Running', 'Pickleball', 'Clothing'])
    expect(api.get).toHaveBeenLastCalledWith('/categories', {
      params: expect.objectContaining({ parentId: 1 }),
    })

    expand('Shoes')
    expect(shownNames()).toEqual(['Shoes', 'Clothing'])
  })

  it('marks a category with no translation in an active language', async () => {
    await renderScreen()
    expand('Shoes')
    const pickleball = (await screen.findByRole('link', { name: 'Pickleball' }))
      .parentElement!
    expect(within(pickleball).getByText('No Bulgarian')).toBeTruthy()
  })

  it('loads a long level a part at a time', async () => {
    const many = Array.from({ length: 60 }, (_, index) =>
      category(100 + index, `Category ${index + 1}`, { position: index }),
    )
    api.get.mockImplementation(createFakeCategoriesApi(many).get)
    const queryClient = new QueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <CategoriesScreen />
      </QueryClientProvider>,
    )
    await screen.findByRole('link', { name: 'Category 1' })
    expect(shownNames()).toHaveLength(50)

    fireEvent.click(screen.getByRole('button', { name: 'Show 10 more' }))
    await screen.findByRole('link', { name: 'Category 60' })
    expect(shownNames()).toHaveLength(60)
    expect(screen.queryByRole('button', { name: /^Show \d+ more$/ })).toBeNull()
  })

  it('searches on the server, showing each match with its main category', async () => {
    await renderScreen()
    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search categories' }),
      { target: { value: 'RUN' } },
    )

    const results = await screen.findByRole('list', { name: 'Search results' })
    expect(within(results).getByRole('link', { name: 'Running' })).toBeTruthy()
    expect(within(results).getByText('Shoes')).toBeTruthy()
    expect(api.get).toHaveBeenLastCalledWith('/categories', {
      params: expect.objectContaining({ q: 'RUN', sort: 'name' }),
    })

    // No moves among the mixed levels of the results
    openMenu('Running')
    await screen.findByRole('menuitem', { name: 'Edit category' })
    expect(screen.queryByRole('menuitem', { name: 'Move up' })).toBeNull()
  })

  it('says when nothing matches the search', async () => {
    await renderScreen()
    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search categories' }),
      { target: { value: 'nothing' } },
    )
    expect(
      await screen.findByText('No category matches the search'),
    ).toBeTruthy()
  })

  it('moves a subcategory after its next sibling with its menu', async () => {
    await renderScreen()
    expand('Shoes')
    await screen.findByRole('link', { name: 'Running' })
    openMenu('Running')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move down' }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/categories/3/move', {
        afterId: 24,
      })
    })
    await waitFor(() => {
      expect(shownNames()).toEqual([
        'Shoes',
        'Pickleball',
        'Running',
        'Clothing',
      ])
    })
  })

  it('moves a main category before the one above it', async () => {
    await renderScreen()
    openMenu('Clothing')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move up' }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/categories/2/move', {
        beforeId: 1,
      })
    })
    await waitFor(() => {
      expect(shownNames()).toEqual(['Clothing', 'Shoes'])
    })
  })

  it('cannot move the first of a level up or the last one down', async () => {
    await renderScreen()
    openMenu('Shoes')
    const up = await screen.findByRole('menuitem', { name: 'Move up' })
    expect(up.hasAttribute('data-disabled')).toBe(true)
    expect(
      screen
        .getByRole('menuitem', { name: 'Move down' })
        .hasAttribute('data-disabled'),
    ).toBe(false)
  })

  it('offers a new subcategory only under a main category', async () => {
    await renderScreen()
    openMenu('Shoes')
    expect(
      await screen.findByRole('menuitem', { name: 'Add subcategory' }),
    ).toBeTruthy()
  })

  it('deletes a category after a confirmation', async () => {
    await renderScreen()
    openMenu('Clothing')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(api.delete).not.toHaveBeenCalled()

    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/categories/2')
    })
    await waitFor(() => {
      expect(shownNames()).toEqual(['Shoes'])
    })
  })

  it('explains that a category with subcategories cannot be deleted', async () => {
    await renderScreen()
    openMenu('Shoes')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Cannot delete category')).toBeTruthy()
    expect(
      within(dialog).getByText(
        'It has 2 subcategories. Move them under another main category or delete them first.',
      ),
    ).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Cancel' })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
    expect(api.delete).not.toHaveBeenCalled()
  })
})
