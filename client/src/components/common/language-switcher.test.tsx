import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n, { LANGUAGE_STORAGE_KEY } from '@/lib/i18n'
import { LanguageSwitcher } from './language-switcher'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

afterEach(async () => {
  window.localStorage.clear()
  await i18n.changeLanguage('en')
})

describe('LanguageSwitcher', () => {
  it('shows the current language', () => {
    render(<LanguageSwitcher />)
    const trigger = screen.getByRole('button', { name: 'Change language' })
    expect(trigger.textContent).toBe('en')
  })

  it('switches to Bulgarian and remembers the choice', async () => {
    render(<LanguageSwitcher />)
    // Base UI opens the menu on click, which Enter on a button becomes in a
    // browser
    fireEvent.click(screen.getByRole('button'))

    const items = screen.getAllByRole('menuitemradio')
    // Each language is named in itself
    expect(items.map((item) => item.textContent)).toEqual([
      'English',
      'Български',
    ])

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Български' }))
    // Picking a language closes the menu
    await waitFor(() => {
      expect(screen.queryAllByRole('menuitemradio')).toHaveLength(0)
    })

    expect(i18n.resolvedLanguage).toBe('bg')
    expect(document.documentElement.lang).toBe('bg')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('bg')
    // The trigger's own label follows the new language
    expect(
      screen.getByRole('button', { name: 'Смяна на езика' }).textContent,
    ).toBe('bg')
  })
})
