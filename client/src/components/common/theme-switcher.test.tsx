import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '@/lib/i18n'
import { ThemeProvider } from '@/context/theme-context'
import { ThemeSwitcher } from './theme-switcher'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  window.localStorage.clear()
  document.documentElement.classList.remove('light', 'dark')
})

describe('ThemeSwitcher', () => {
  it('switches between the light and the dark theme', () => {
    // The system prefers light: matchMedia is stubbed in test/setup.ts
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>,
    )
    const html = document.documentElement
    expect(html.classList.contains('light')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(html.classList.contains('dark')).toBe(true)
    expect(window.localStorage.getItem('theme')).toBe('dark')

    fireEvent.click(
      screen.getByRole('button', { name: 'Switch to light mode' }),
    )
    expect(html.classList.contains('light')).toBe(true)
  })
})
