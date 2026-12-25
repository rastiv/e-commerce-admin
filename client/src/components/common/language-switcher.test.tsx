import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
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

  it('switches to Bulgarian and remembers the choice', () => {
    render(<LanguageSwitcher />)
    // Radix opens the menu on keyboard input in jsdom
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' })

    const items = screen.getAllByRole('menuitemradio')
    // Each language is named in itself
    expect(items.map((item) => item.textContent)).toEqual([
      'English',
      'Български',
    ])

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Български' }))

    expect(i18n.resolvedLanguage).toBe('bg')
    expect(document.documentElement.lang).toBe('bg')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('bg')
    // The trigger's own label follows the new language
    expect(
      screen.getByRole('button', { name: 'Смяна на езика' }).textContent,
    ).toBe('bg')
  })
})
