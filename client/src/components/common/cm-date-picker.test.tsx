import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import i18n from '@/lib/i18n'
import { Form } from '@/components/ui/form'
import { CMDatePicker } from './cm-date-picker'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

const DatePickerForm = () => {
  const form = useForm({ defaultValues: { birthDate: new Date(2000, 9, 20) } })
  return (
    <Form {...form}>
      <CMDatePicker inputName="birthDate" label="Birth date" />
    </Form>
  )
}

const monthDropdown = () =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: /month/i })

describe('CMDatePicker', () => {
  // The month used to be controlled without onMonthChange, so with a date
  // chosen the arrows and the dropdowns could not leave its month
  it('opens on the chosen month and moves away from it', () => {
    render(<DatePickerForm />)
    // FormControl ties the button to its label, which names it
    fireEvent.click(screen.getByRole('button', { name: 'Birth date' }))

    // Months are counted from 0, so 9 is October
    expect(monthDropdown().value).toBe('9')

    fireEvent.click(screen.getByRole('button', { name: /next month/i }))
    expect(monthDropdown().value).toBe('10')

    fireEvent.change(monthDropdown(), { target: { value: '2' } })
    expect(monthDropdown().value).toBe('2')
  })
})
