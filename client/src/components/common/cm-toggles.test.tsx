import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import i18n from '@/lib/i18n'
import { Form } from '@/components/ui/form'
import { CMSwitchBox } from './cm-switch-box'
import type { UseFormReturn } from 'react-hook-form'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

// Renders the field in a form and hands the form out, so a test can read
// the value the field wrote
const renderInForm = <TValues extends Record<string, unknown>>(
  defaultValues: TValues,
  field: React.ReactNode,
) => {
  const result: { form?: UseFormReturn<TValues> } = {}
  const TestForm = () => {
    const form = useForm<TValues>({
      defaultValues: defaultValues as never,
    })
    result.form = form
    return <Form {...form}>{field}</Form>
  }
  render(<TestForm />)
  return () => result.form!.getValues()
}

const isChecked = (element: HTMLElement) =>
  element.getAttribute('aria-checked') === 'true'

describe('CMSwitchBox', () => {
  it('switches with a click on the switch or on its label', () => {
    const values = renderInForm(
      { isActive: true },
      <CMSwitchBox inputName="isActive" label="Status" />,
    )
    // The label names the switch, through the hidden input it points to
    const toggle = screen.getByRole('switch', { name: 'Status' })
    expect(isChecked(toggle)).toBe(true)

    fireEvent.click(toggle)
    expect(isChecked(toggle)).toBe(false)
    expect(values().isActive).toBe(false)

    fireEvent.click(screen.getByText('Status'))
    expect(isChecked(toggle)).toBe(true)
    expect(values().isActive).toBe(true)
  })

  it('does not switch when disabled', () => {
    const values = renderInForm(
      { isActive: true },
      <CMSwitchBox inputName="isActive" label="Status" disabled />,
    )
    const toggle = screen.getByRole('switch', { name: 'Status' })
    expect(toggle.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(toggle)
    expect(isChecked(toggle)).toBe(true)
    expect(values().isActive).toBe(true)
  })
})
