import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/lib/i18n'
import { useLabels } from './use-labels'

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('useLabels', () => {
  it('shows a stored id by its label in the active language', async () => {
    const { result } = renderHook(() => useLabels())
    expect(result.current.roleLabel('administrator')).toBe('Administrator')
    expect(result.current.permissionLabel('add_user')).toBe('Add user')
    expect(result.current.avatarLabel('santa-clous')).toBe('Santa Claus')

    await act(async () => {
      await i18n.changeLanguage('bg')
    })
    expect(result.current.roleLabel('administrator')).toBe('Администратор')
    expect(result.current.permissionLabel('view_users')).toBe(
      'Преглед на потребители',
    )
  })

  it('names countries in the active language and sorts them by name', async () => {
    const { result } = renderHook(() => useLabels())
    expect(result.current.countryLabel('DE')).toBe('Germany')
    expect(result.current.countryLabel('CH')).toBe('Switzerland')

    await act(async () => {
      await i18n.changeLanguage('bg')
    })
    expect(result.current.countryLabel('DE')).toBe('Германия')
    expect(result.current.genderLabel('female')).toBe('Жена')

    const labels = result.current.countryOptions.map(({ label }) => label)
    expect(labels).toEqual([...labels].sort(new Intl.Collator('bg').compare))
    // Sorted by the Bulgarian name, not by the code: Австралия before Австрия
    expect(labels.indexOf('Австралия')).toBeLessThan(labels.indexOf('Австрия'))
  })

  it('shows an unknown id as it is', () => {
    const { result } = renderHook(() => useLabels())
    expect(result.current.roleLabel('owner')).toBe('owner')
    expect(result.current.permissionLabel('fly_plane')).toBe('fly_plane')
    expect(result.current.countryLabel('not a code')).toBe('not a code')
  })

  it('names languages in the active language, with their name in itself', async () => {
    const { result } = renderHook(() => useLabels())
    expect(result.current.languageLabel('de')).toBe('German')
    const option = (code: string) =>
      result.current.languageOptions.find((o) => o.value === code)?.label
    expect(option('de')).toBe('German (Deutsch)')
    // The same name twice is shown once
    expect(option('en')).toBe('English')

    await act(async () => {
      await i18n.changeLanguage('bg')
    })
    expect(result.current.languageLabel('de')).toBe('немски')
    expect(option('bg')).toBe('български')
    const labels = result.current.languageOptions.map((o) => o.label)
    expect(labels).toEqual([...labels].sort(new Intl.Collator('bg').compare))
  })
})
