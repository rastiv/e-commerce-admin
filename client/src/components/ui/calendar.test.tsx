import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import i18n from '@/lib/i18n'
import { Calendar } from './calendar'

afterEach(async () => {
  await i18n.changeLanguage('en')
})

// December 2026 starts on a Tuesday, so the first day shown tells which
// day the week starts on
const firstDayShown = () =>
  screen
    .getAllByRole('button')
    .find((button) => button.hasAttribute('data-day'))
    ?.getAttribute('aria-label')

describe('Calendar', () => {
  it('uses British English, with weeks that start on Monday', async () => {
    await i18n.changeLanguage('en')
    render(<Calendar mode="single" month={new Date(2026, 11, 1)} />)

    expect(firstDayShown()).toBe('Monday, 30 November 2026')
    expect(
      screen.getByRole('button', { name: 'Go to the Next Month' }),
    ).toBeTruthy()
  })

  it('follows Bulgarian, including its hidden texts', async () => {
    await i18n.changeLanguage('bg')
    render(<Calendar mode="single" month={new Date(2026, 11, 1)} />)

    expect(firstDayShown()).toBe('понеделник, 30 ноември 2026')
    expect(
      screen.getByRole('button', { name: 'Към следващия месец' }),
    ).toBeTruthy()
  })
})
