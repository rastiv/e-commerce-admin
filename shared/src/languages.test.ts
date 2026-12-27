import { describe, expect, it } from 'vitest'
import { LANGUAGE_CODES, isLanguageCode } from './languages'

describe('LANGUAGE_CODES', () => {
  it('are unique two-letter codes in order', () => {
    expect(new Set(LANGUAGE_CODES).size).toBe(LANGUAGE_CODES.length)
    for (const code of LANGUAGE_CODES) expect(code).toMatch(/^[a-z]{2}$/)
    expect([...LANGUAGE_CODES]).toEqual([...LANGUAGE_CODES].sort())
  })

  // The client names them with Intl.DisplayNames, which gives the code
  // back for a language it does not know
  it('are languages that Intl can name', () => {
    const names = new Intl.DisplayNames(['en'], { type: 'language' })
    for (const code of LANGUAGE_CODES) expect(names.of(code)).not.toBe(code)
  })

  it('tell a known code from any other text', () => {
    expect(isLanguageCode('bg')).toBe(true)
    expect(isLanguageCode('BG')).toBe(false)
    expect(isLanguageCode('xx')).toBe(false)
  })
})
