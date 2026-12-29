import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '@/lib/i18n'
import { RichTextEditor } from './rich-text-editor'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

const renderEditor = (value: string) => {
  const onChange = vi.fn<(html: string) => void>()
  const view = render(<RichTextEditor value={value} onChange={onChange} />)
  return {
    onChange,
    show: (next: string) =>
      view.rerender(<RichTextEditor value={next} onChange={onChange} />),
  }
}

const content = () => screen.getByRole('textbox').innerHTML

const button = (name: string) => screen.getByRole('button', { name })

const addLink = async (address: string) => {
  fireEvent.click(button('Link'))
  fireEvent.change(
    await screen.findByRole('textbox', { name: 'Link address' }),
    {
      target: { value: address },
    },
  )
  fireEvent.click(button('Apply'))
}

describe('RichTextEditor', () => {
  it('keeps only the allowed formatting', () => {
    renderEditor(
      '<h3>Care</h3><p style="color:red">a <strong>b</strong> <u>c</u></p>' +
        '<ul><li><p>d</p></li></ul>',
    )
    expect(content()).toBe(
      '<h3>Care</h3><p>a <strong>b</strong> c</p><ul><li><p>d</p></li></ul>',
    )
  })

  it('formats the line, and shows the button as pressed', async () => {
    const { onChange } = renderEditor('<p>Care</p>')
    // Opening a text is not a change to undo
    expect(button('Undo').hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(button('Subheading'))
    expect(onChange).toHaveBeenLastCalledWith('<h3>Care</h3>')
    await waitFor(() =>
      expect(button('Subheading').getAttribute('aria-pressed')).toBe('true'),
    )
    fireEvent.click(button('Undo'))
    expect(onChange).toHaveBeenLastCalledWith('<p>Care</p>')
  })

  it('writes a link, and refuses one that is not a site or an email', async () => {
    const { onChange } = renderEditor('')
    await addLink('javascript:alert(1)')
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()

    fireEvent.change(screen.getByRole('textbox', { name: 'Link address' }), {
      target: { value: 'example.com/size' },
    })
    fireEvent.click(button('Apply'))
    expect(onChange).toHaveBeenLastCalledWith(
      '<p><a href="https://example.com/size">example.com/size</a></p>',
    )
  })

  it('shows a value from outside, as when the form is reset', () => {
    const { onChange, show } = renderEditor('<p>a</p>')
    show('<p>b</p>')
    expect(content()).toBe('<p>b</p>')
    show('')
    expect(content()).toMatch(/^<p>(<br[^>]*>)?<\/p>$/)
    expect(onChange).not.toHaveBeenCalled()
  })
})
