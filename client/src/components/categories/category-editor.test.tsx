import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import i18n from '@/lib/i18n'
import {
  NO_PARENT,
  categoryFormSchema,
  toCategoryFormValues,
} from '@/schemas/category-form'
import { category, createFakeCategoriesApi } from '@/test/fake-categories-api'
import { CategoryEditor } from './category-editor'
import type * as ApiClient from '@/lib/api-client'
import type * as Router from '@tanstack/react-router'
import type { CatalogLanguage } from '@/types/language'
import type { CategoryFormType } from '@/schemas/category-form'

const language = (code: string, position: number): CatalogLanguage => ({
  code,
  name: code,
  position,
  isDefault: position === 0,
  isActive: true,
  translationCount: 0,
  createdAt: '2026-01-05T08:00:00.000Z',
  updatedAt: '2026-01-05T08:00:00.000Z',
})

const LANGUAGES = [language('en', 0), language('bg', 1)]

// The form's footer goes back through the router
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useLocation: () => ({ pathname: '/categories/create' }),
  useRouter: () => ({ navigate: vi.fn(), history: { go: vi.fn() } }),
}))

// The main categories the parent field searches
const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClient>()),
  apiClient: api,
}))

beforeEach(async () => {
  vi.clearAllMocks()
  api.get.mockImplementation(
    createFakeCategoriesApi([
      category(1, 'Shoes'),
      category(2, 'Clothing', { position: 1 }),
      category(3, 'Running', { parentId: 1 }),
    ]).get,
  )
  await i18n.changeLanguage('en')
})

function Editor({
  onSubmit,
}: {
  onSubmit: (values: CategoryFormType) => void
}) {
  const form = useForm<CategoryFormType>({
    resolver: zodResolver(categoryFormSchema('en')),
    defaultValues: toCategoryFormValues(LANGUAGES),
  })
  return (
    <CategoryEditor
      title="Create category"
      form={form}
      languages={LANGUAGES}
      isPending={false}
      onSubmit={onSubmit}
    />
  )
}

const renderEditor = (onSubmit: (values: CategoryFormType) => void) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Editor onSubmit={onSubmit} />
    </QueryClientProvider>,
  )

const tabs = () => screen.getAllByRole('tab').map((tab) => tab.textContent)

// The name field of the open tab: the hidden tabs' fields are left out
const nameField = () => screen.getByRole('textbox', { name: 'Name' })

const openTab = (name: string) => {
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${name}`) }))
}

describe('CategoryEditor', () => {
  it('has a tab for each language, marking those with no translation', () => {
    renderEditor(vi.fn())
    expect(tabs()).toEqual([
      'English(no translation)',
      'Bulgarian(no translation)',
    ])

    fireEvent.change(nameField(), { target: { value: 'Shoes' } })
    expect(tabs()).toEqual(['English', 'Bulgarian(no translation)'])
  })

  it('keeps each language in its own tab', () => {
    renderEditor(vi.fn())
    fireEvent.change(nameField(), { target: { value: 'Shoes' } })
    openTab('Bulgarian')
    expect((nameField() as HTMLInputElement).value).toBe('')
    fireEvent.change(nameField(), { target: { value: 'Обувки' } })

    openTab('English')
    expect((nameField() as HTMLInputElement).value).toBe('Shoes')
    expect(tabs()).toEqual(['English', 'Bulgarian'])
  })

  it('opens the tab with an error when the form is sent', async () => {
    const onSubmit = vi.fn()
    renderEditor(onSubmit)
    openTab('Bulgarian')
    fireEvent.change(nameField(), { target: { value: 'Обувки' } })

    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    await waitFor(() => {
      expect(
        screen
          .getByRole('tab', { name: /^English/ })
          .getAttribute('aria-selected'),
      ).toBe('true')
    })
    expect(screen.getByText('This field is required')).toBeTruthy()
    expect(tabs()[0]).toBe('English(has errors)')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('sends the translations once the default language has a name', async () => {
    const onSubmit = vi.fn()
    renderEditor(onSubmit)
    fireEvent.change(nameField(), { target: { value: ' Shoes ' } })

    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        {
          parentId: NO_PARENT,
          translations: {
            en: { name: 'Shoes', description: '' },
            bg: { name: '', description: '' },
          },
        },
        expect.anything(),
      )
    })
  })

  it('searches the main categories on the server, and sends the chosen one', async () => {
    const onSubmit = vi.fn()
    renderEditor(onSubmit)
    fireEvent.change(nameField(), { target: { value: 'Trail' } })

    const parent = screen.getByRole('combobox', { name: 'Main category' })
    fireEvent.input(parent, {
      target: { value: 'clo' },
      inputType: 'insertText',
    })
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/categories', {
        params: expect.objectContaining({ parentId: 'none', q: 'clo' }),
      })
    })
    fireEvent.click(await screen.findByRole('option', { name: 'Clothing' }))

    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ parentId: '2' }),
        expect.anything(),
      )
    })
  })
})
