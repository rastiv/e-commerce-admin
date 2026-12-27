import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import i18n from '@/lib/i18n'
import { Form } from '@/components/ui/form'
import { CMCombobox } from './cm-combobox'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

const COUNTRIES = [
  { value: 'BG', label: 'Bulgaria' },
  { value: 'DE', label: 'Germany' },
  { value: 'GR', label: 'Greece' },
]

let formValues: () => { country: string }

const CountryForm = ({ country }: { country: string }) => {
  const form = useForm({ defaultValues: { country } })
  formValues = form.getValues
  return (
    <Form {...form}>
      <CMCombobox
        inputName="country"
        label="Country"
        placeholder="Select country"
        data={COUNTRIES}
      />
    </Form>
  )
}

const input = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Country' })

// Typing, as a browser reports it. Base UI opens the list only on input
// that has an inputType, so the browser's autofill does not open it.
const type = (text: string) => {
  fireEvent.input(input(), {
    target: { value: text },
    inputType: 'insertText',
  })
}

describe('CMCombobox', () => {
  // The form keeps the code, and the field shows its name
  it('shows the label of the chosen value', () => {
    render(<CountryForm country="DE" />)
    expect(input().value).toBe('Germany')
  })

  it('shows the placeholder when nothing is chosen', () => {
    render(<CountryForm country="" />)
    expect(input().value).toBe('')
    expect(input().placeholder).toBe('Select country')
  })

  it('filters by what is typed and sets the code', async () => {
    render(<CountryForm country="" />)
    type('gr')

    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual(['Greece'])

    fireEvent.click(options[0])
    await waitFor(() => {
      expect(formValues().country).toBe('GR')
    })
    expect(input().value).toBe('Greece')
  })

  it('says so when nothing matches', async () => {
    render(<CountryForm country="" />)
    type('xyz')

    expect(await screen.findByText('No item found')).toBeTruthy()
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })

  it('opens the whole list from its button', async () => {
    render(<CountryForm country="" />)
    fireEvent.click(screen.getByRole('button', { name: 'Show options' }))

    expect(await screen.findAllByRole('option')).toHaveLength(3)
  })
})
