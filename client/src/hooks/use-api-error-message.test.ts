import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/lib/i18n'
import { ApiError } from '@/lib/api-client'
import { useApiErrorMessage } from './use-api-error-message'

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('useApiErrorMessage', () => {
  it('translates an API error code in the active language', async () => {
    const { result } = renderHook(() => useApiErrorMessage())
    const error = new ApiError('email_taken', 409)
    expect(result.current(error)).toBe('This email address is already in use.')

    await act(async () => {
      await i18n.changeLanguage('bg')
    })
    expect(result.current(error)).toBe('Този имейл адрес вече се използва.')
  })

  // A code that sends a count, such as has_translations, gets the plural
  // form for it
  it('puts the count the API sends in the message', async () => {
    const { result } = renderHook(() => useApiErrorMessage())
    expect(result.current(new ApiError('has_translations', 409, 1))).toBe(
      'This language has 1 translation. Deactivate it instead of deleting it.',
    )
    expect(result.current(new ApiError('missing_translations', 409, 26))).toBe(
      '26 categories and products have no translation in this language yet.',
    )

    await act(async () => {
      await i18n.changeLanguage('bg')
    })
    expect(result.current(new ApiError('has_translations', 409, 26))).toBe(
      'Този език има 26 превода. Деактивирайте го, вместо да го изтривате.',
    )
  })

  it('gives an unknown code a general message', () => {
    const { result } = renderHook(() => useApiErrorMessage())
    expect(result.current(new ApiError('internal_error', 500))).toBe(
      'Something went wrong on the server.',
    )
    expect(result.current(new ApiError('network'))).toBe(
      'The server could not be reached.',
    )
  })

  it('keeps the message of an error that is not from the API', () => {
    const { result } = renderHook(() => useApiErrorMessage())
    expect(result.current(new Error('Brand name is taken'))).toBe(
      'Brand name is taken',
    )
  })
})
