import { describe, expect, it } from 'vitest'
import { seedProducts } from '../seed/products.ts'
import { cleanRichText, textOf } from '../src/lib/rich-text'

describe('cleanRichText', () => {
  it('keeps what the editor writes', () => {
    const html =
      '<h3>Care</h3><p>Wash <strong>cold</strong>, <em>gently</em>.</p>' +
      '<ul><li><p>One</p></li></ul><ol><li><p>Two</p></li></ol>' +
      '<p><a href="https://example.com/?a=1&amp;b=2">Guide</a></p>'
    expect(cleanRichText(html)).toBe(html)
  })

  it('removes scripts, handlers, styles and other tags', () => {
    for (const [dirty, clean] of [
      ['<p>a<script>alert(1)</script></p>', '<p>a</p>'],
      ['<p onclick="x()" style="color:red" class="y">a</p>', '<p>a</p>'],
      ['a<img src=x onerror=alert(1)>', 'a'],
      ['<svg><script>alert(1)</script></svg>a', 'a'],
      ['<iframe src="https://example.com"></iframe>a', 'a'],
      ['<style>p{}</style><div>a</div>', 'a'],
      ['<scr<script>ipt>alert(1)</script>', ''],
    ]) {
      expect(cleanRichText(dirty)).not.toMatch(/<(?!\/?p>)|onerror|onclick/)
      if (clean) expect(cleanRichText(dirty)).toBe(clean)
    }
  })

  it('leaves the text of a link that is not allowed', () => {
    for (const href of [
      'javascript:alert(1)',
      'jav&#x09;ascript:alert(1)',
      '//example.com',
      'data:text/html,x',
    ]) {
      expect(cleanRichText(`<p><a href="${href}">a</a></p>`)).toBe('<p>a</p>')
    }
    expect(
      cleanRichText('<a href="https://example.com" onclick="x()">a</a>'),
    ).toBe('<a href="https://example.com">a</a>')
  })

  it('writes other tags for the same formatting as the editor does', () => {
    expect(cleanRichText('<h1>a</h1><b>b</b><i>c</i>')).toBe(
      '<h3>a</h3><strong>b</strong><em>c</em>',
    )
  })

  it('leaves the demo descriptions as they are', () => {
    for (const { translations } of seedProducts) {
      for (const { description } of Object.values(translations)) {
        if (description) expect(cleanRichText(description)).toBe(description)
      }
    }
  })
})

describe('textOf', () => {
  it('gives the text that shows', () => {
    expect(textOf('<p>A &amp; <strong>B</strong> &lt;3</p>')).toBe('A & B <3')
    expect(textOf('<p></p>')).toBe('')
  })
})
