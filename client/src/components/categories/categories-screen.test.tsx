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
import { deleteCategory, reorderCategories } from '@/api/categories'
import { CategoriesScreen } from './categories-screen'
import type { ComponentProps } from 'react'
import type * as CategoriesApi from '@/api/categories'
import type * as Router from '@tanstack/react-router'
import type { Category } from '@/types/category'

const category = (
  id: number,
  name: string,
  extra: Partial<Category> = {},
): Category => ({
  id,
  name,
  parentId: null,
  position: 0,
  description: null,
  parent: null,
  childCount: 0,
  missingLanguages: [],
  createdAt: '2026-01-05T08:00:00.000Z',
  updatedAt: '2026-01-05T08:00:00.000Z',
  ...extra,
})

// As the API sends them, each level by position
const CATEGORIES = [
  category(1, 'Shoes', { childCount: 2, description: 'All footwear' }),
  category(3, 'Running', { parentId: 1 }),
  category(2, 'Clothing', { position: 1 }),
  category(24, 'Pickleball', {
    parentId: 1,
    position: 1,
    missingLanguages: ['bg'],
  }),
]

vi.mock('@/api/categories', async (importOriginal) => ({
  ...(await importOriginal<typeof CategoriesApi>()),
  deleteCategory: vi.fn(() => Promise.resolve()),
  reorderCategories: vi.fn(() => Promise.resolve()),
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

beforeEach(async () => {
  vi.clearAllMocks()
  await i18n.changeLanguage('en')
})

const renderScreen = () => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(['categories', { lang: 'en' }], CATEGORIES)
  render(
    <QueryClientProvider client={queryClient}>
      <CategoriesScreen />
    </QueryClientProvider>,
  )
}

// The names the tree shows, in its order
const shownNames = () =>
  within(screen.getByRole('list', { name: 'Categories' }))
    .queryAllByRole('link')
    .map((link) => link.textContent)

const openMenu = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: `Actions for ${name}` }))
}

describe('CategoriesScreen', () => {
  it('shows the main categories with their subcategories under them', () => {
    renderScreen()
    expect(shownNames()).toEqual(['Shoes', 'Running', 'Pickleball', 'Clothing'])
    expect(screen.getByText('2 subcategories')).toBeTruthy()
    expect(screen.getByText('All footwear')).toBeTruthy()
  })

  it('marks a category with no translation in an active language', () => {
    renderScreen()
    const pickleball = screen.getByRole('link', {
      name: 'Pickleball',
    }).parentElement!
    expect(within(pickleball).getByText('No Bulgarian')).toBeTruthy()
    expect(screen.getAllByText('No Bulgarian')).toHaveLength(1)
  })

  it('hides and shows the subcategories of a main category', () => {
    renderScreen()
    const toggle = screen.getByRole('button', {
      name: 'Show or hide the subcategories of Shoes',
    })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(shownNames()).toEqual(['Shoes', 'Clothing'])

    fireEvent.click(toggle)
    expect(shownNames()).toHaveLength(4)
  })

  it('searches the names, keeping the main category of each match', () => {
    renderScreen()
    const search = screen.getByRole('searchbox', { name: 'Search categories' })

    fireEvent.change(search, { target: { value: 'RUN' } })
    expect(shownNames()).toEqual(['Shoes', 'Running'])

    fireEvent.change(search, { target: { value: 'nothing' } })
    expect(screen.getByText('No category matches the search')).toBeTruthy()
  })

  it('moves a category within its level with its menu', async () => {
    renderScreen()
    openMenu('Running')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move down' }))

    await waitFor(() => {
      expect(reorderCategories).toHaveBeenCalledWith(
        { parentId: 1, ids: [24, 3] },
        expect.anything(),
      )
    })
    // At once, before the API answers
    expect(shownNames()).toEqual(['Shoes', 'Pickleball', 'Running', 'Clothing'])
  })

  it('moves a main category with its subcategories', async () => {
    renderScreen()
    openMenu('Clothing')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move up' }))

    await waitFor(() => {
      expect(reorderCategories).toHaveBeenCalledWith(
        { parentId: null, ids: [2, 1] },
        expect.anything(),
      )
    })
    expect(shownNames()).toEqual(['Clothing', 'Shoes', 'Running', 'Pickleball'])
  })

  it('cannot move the first of a level up or the last one down', async () => {
    renderScreen()
    openMenu('Pickleball')
    const down = await screen.findByRole('menuitem', { name: 'Move down' })
    expect(down.hasAttribute('data-disabled')).toBe(true)
    expect(
      screen
        .getByRole('menuitem', { name: 'Move up' })
        .hasAttribute('data-disabled'),
    ).toBe(false)
  })

  it('offers a new subcategory only under a main category', async () => {
    renderScreen()
    openMenu('Shoes')
    expect(
      await screen.findByRole('menuitem', { name: 'Add subcategory' }),
    ).toBeTruthy()
  })

  it('offers no subcategory under a subcategory', async () => {
    renderScreen()
    openMenu('Running')
    await screen.findByRole('menuitem', { name: 'Edit category' })
    expect(
      screen.queryByRole('menuitem', { name: 'Add subcategory' }),
    ).toBeNull()
  })

  it('deletes a category after a confirmation', async () => {
    renderScreen()
    openMenu('Clothing')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(deleteCategory).not.toHaveBeenCalled()

    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => {
      expect(deleteCategory).toHaveBeenCalledWith(2, expect.anything())
    })
  })

  it('explains that a category with subcategories cannot be deleted', async () => {
    renderScreen()
    openMenu('Shoes')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Cannot delete category')).toBeTruthy()
    expect(
      within(dialog).getByText(
        'It has 2 subcategories. Move them under another main category or delete them first.',
      ),
    ).toBeTruthy()
    // Nothing to choose: one button, which closes it
    expect(within(dialog).queryByRole('button', { name: 'Cancel' })).toBeNull()
    expect(within(dialog).queryByRole('button', { name: 'Delete' })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
    expect(deleteCategory).not.toHaveBeenCalled()
  })
})
