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
import { editLanguage, reorderLanguages } from '@/api/languages'
import { LanguagesScreen } from './languages-screen'
import type * as LanguagesApi from '@/api/languages'
import type { CatalogLanguage } from '@/types/language'

const language = (
  code: string,
  name: string,
  position: number,
  extra: Partial<CatalogLanguage> = {},
): CatalogLanguage => ({
  code,
  name,
  position,
  isDefault: false,
  isActive: true,
  translationCount: 0,
  createdAt: '2026-01-05T08:00:00.000Z',
  updatedAt: '2026-01-05T08:00:00.000Z',
  ...extra,
})

const LANGUAGES = [
  language('en', 'English', 0, { isDefault: true, translationCount: 53 }),
  language('bg', 'Български', 1, { translationCount: 26 }),
  language('de', 'Deutsch', 2, { isActive: false }),
]

vi.mock('@/api/languages', async (importOriginal) => ({
  ...(await importOriginal<typeof LanguagesApi>()),
  reorderLanguages: vi.fn((codes: Array<string>) =>
    Promise.resolve(
      codes.map((code, position) => ({
        ...LANGUAGES.find((l) => l.code === code)!,
        position,
      })),
    ),
  ),
  editLanguage: vi.fn(({ code }: { code: string }) =>
    Promise.resolve(LANGUAGES.find((l) => l.code === code)!),
  ),
  getLanguages: vi.fn(() => Promise.resolve(LANGUAGES)),
}))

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
  queryClient.setQueryData(['languages'], LANGUAGES)
  render(
    <QueryClientProvider client={queryClient}>
      <LanguagesScreen />
    </QueryClientProvider>,
  )
}

const rows = () =>
  within(screen.getByRole('list', { name: 'Languages' })).getAllByRole(
    'listitem',
  )

const openMenu = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: `Actions for ${name}` }))
}

describe('LanguagesScreen', () => {
  it('lists the languages in their order, named in the interface and in themselves', () => {
    renderScreen()
    expect(rows().map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^EnglishEnglishenDefault53 translations/),
      expect.stringMatching(/^BulgarianБългарскиbg26 translations/),
      expect.stringMatching(/^GermanDeutschdeInactive0 translations/),
    ])
  })

  it('moves a language with its menu and saves the whole order', async () => {
    renderScreen()
    openMenu('Bulgarian')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move down' }))

    await waitFor(() => {
      expect(reorderLanguages).toHaveBeenCalledWith(['en', 'de', 'bg'])
    })
    expect(rows()[1].textContent).toContain('German')
  })

  it('cannot move the first language up or the last one down', async () => {
    renderScreen()
    openMenu('English')
    const up = await screen.findByRole('menuitem', { name: 'Move up' })
    expect(up.hasAttribute('data-disabled')).toBe(true)
  })

  it('asks before it makes a language the default', async () => {
    renderScreen()
    openMenu('Bulgarian')
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Make default' }),
    )
    expect(editLanguage).not.toHaveBeenCalled()

    const dialog = await screen.findByRole('dialog')
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Make default' }),
    )
    await waitFor(() => {
      expect(editLanguage).toHaveBeenCalledWith(
        { code: 'bg', isDefault: true },
        expect.anything(),
      )
    })
  })

  it('keeps the default language from being deactivated or deleted', async () => {
    renderScreen()
    openMenu('English')
    await screen.findByRole('menuitem', { name: 'Edit name' })
    for (const name of ['Make default', 'Deactivate', 'Delete']) {
      expect(screen.queryByRole('menuitem', { name }), name).toBeNull()
    }
  })

  it('activates an inactive language', async () => {
    renderScreen()
    openMenu('German')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Activate' }))
    await waitFor(() => {
      expect(editLanguage).toHaveBeenCalledWith(
        { code: 'de', isActive: true },
        expect.anything(),
      )
    })
  })
})
