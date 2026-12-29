import { describe, expect, it } from 'vitest'
import { isAllowedLink } from './rich-text'

describe('isAllowedLink', () => {
  it('allows links to sites and email addresses', () => {
    expect(isAllowedLink('https://example.com/a?b=1')).toBe(true)
    expect(isAllowedLink('HTTP://example.com')).toBe(true)
    expect(isAllowedLink('mailto:shop@example.com')).toBe(true)
  })

  it('refuses scripts, paths and what is not a link', () => {
    for (const href of [
      'javascript:alert(1)',
      ' javascript:alert(1)',
      'data:text/html,x',
      '//example.com',
      '/products',
      'https://',
      'https://a b',
      '',
    ]) {
      expect(isAllowedLink(href)).toBe(false)
    }
  })
})
