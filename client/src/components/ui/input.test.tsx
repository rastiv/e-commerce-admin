import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Input } from './input'
import type { ComponentProps } from 'react'

function Field({
  start = '',
  ...props
}: ComponentProps<typeof Input> & { start?: string }) {
  const [value, setValue] = useState(start)
  return (
    <Input
      {...props}
      value={value}
      onChange={({ target }) => setValue(target.value)}
    />
  )
}

// What the field holds after the text is typed or pasted into it
const typed = (value: string, props: ComponentProps<typeof Field>) => {
  const { unmount } = render(<Field {...props} />)
  const input = screen.getByRole<HTMLInputElement>('textbox')
  fireEvent.change(input, { target: { value } })
  const result = input.value
  unmount()
  return result
}

describe('Input', () => {
  it.each([
    ['11', '11'],
    ['11g', '1'],
    ['-5', '1'],
    ['9.5', '1'],
    ['1 000', '1000'],
    ['20%', '20'],
    ['', ''],
  ])('keeps a whole number from %s as %s', (text, value) => {
    expect(typed(text, { inputMode: 'numeric', start: '1' })).toBe(value)
  })

  it.each([
    ['49.90', '49.90'],
    ['49,9', '49,9'],
    ['49,', '49,'],
    ['1 250,50 €', '1250,50'],
    ['49.905', '1'],
    ['1,250.50', '1'],
    ['4e2', '1'],
  ])('keeps an amount from %s as %s', (text, value) => {
    expect(typed(text, { inputMode: 'decimal', start: '1' })).toBe(value)
  })

  it('lets a text that does not fit be deleted', () => {
    expect(typed('7.5', { inputMode: 'numeric', start: '7.50' })).toBe('7.5')
    expect(typed('7.500', { inputMode: 'numeric', start: '7.50' })).toBe('7.50')
  })

  it('takes any text without an inputMode, or what is allowed', () => {
    expect(typed('11 g', {})).toBe('11 g')
    const time = { inputMode: 'numeric', allowed: /^[\d:]*$/ } as const
    expect(typed('18:30', time)).toBe('18:30')
    expect(typed('18h', time)).toBe('')
  })
})
