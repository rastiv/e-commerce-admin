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

  it('shows an unknown id as it is', () => {
    const { result } = renderHook(() => useLabels())
    expect(result.current.roleLabel('owner')).toBe('owner')
    expect(result.current.permissionLabel('fly_plane')).toBe('fly_plane')
  })
})
