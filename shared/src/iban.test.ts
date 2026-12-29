import { describe, expect, it } from 'vitest'
import { formatIban, isIban, normalizeIban } from './iban'

// The examples that the IBAN standard publishes, not real accounts
const EXAMPLE = 'BG80BNBG96611020345678'

describe('isIban', () => {
  it('accepts a right one', () => {
    expect(isIban(EXAMPLE)).toBe(true)
    expect(isIban('DE89370400440532013000')).toBe(true)
  })

  it('refuses a mistyped one', () => {
    expect(isIban('BG80BNBG96611020345679')).toBe(false)
    expect(isIban('BG08BNBG96611020345678')).toBe(false)
    expect(isIban('BG80')).toBe(false)
    expect(isIban('')).toBe(false)
  })
})

it('stores an IBAN without spaces and shows it in groups of four', () => {
  expect(normalizeIban(' bg80 BNBG 9661 1020 3456 78')).toBe(EXAMPLE)
  expect(formatIban(EXAMPLE)).toBe('BG80 BNBG 9661 1020 3456 78')
})
