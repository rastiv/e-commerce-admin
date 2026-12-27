import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import i18n from '@/lib/i18n'
import { Form } from '@/components/ui/form'
import { LanguageForm } from './language-form'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

let formValues: () => Record<string, unknown>

const CreateForm = () => {
  const form = useForm({
    defaultValues: { code: '', name: '', isActive: true, position: '' },
  })
  formValues = form.getValues
  return (
    <Form {...form}>
      <LanguageForm mode="create" addedCodes={['en', 'bg']} />
    </Form>
  )
}

const EditForm = () => {
  const form = useForm({ defaultValues: { name: 'Deutsch' } })
  return (
    <Form {...form}>
      <LanguageForm mode="edit" code="de" />
    </Form>
  )
}

const codeInput = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Language' })
const nameInput = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Native name' })

// Typing, as a browser reports it: Base UI opens the list only on input
// that has an inputType
const type = (text: string) => {
  fireEvent.input(codeInput(), {
    target: { value: text },
    inputType: 'insertText',
  })
}

const pick = async (text: string, option: string) => {
  type(text)
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

describe('LanguageForm, adding a language', () => {
  it('offers the languages not added yet, by both their names', async () => {
    render(<CreateForm />)

    type('germ')
    expect(
      (await screen.findAllByRole('option')).map((o) => o.textContent),
    ).toEqual(['German (Deutsch)'])

    // Found by its name in itself too
    type('deutsch')
    expect(
      await screen.findByRole('option', { name: 'German (Deutsch)' }),
    ).toBeTruthy()

    // English and Bulgarian are there already
    type('bulgar')
    expect(await screen.findByText('No item found')).toBeTruthy()
  })

  it('fills in the name in itself, with a capital letter', async () => {
    render(<CreateForm />)
    await pick('fren', 'French (Français)')

    await waitFor(() => {
      expect(formValues()).toMatchObject({ code: 'fr', name: 'Français' })
    })
    expect(nameInput().value).toBe('Français')

    // Another choice replaces a name the form filled in
    await pick('germ', 'German (Deutsch)')
    await waitFor(() => {
      expect(nameInput().value).toBe('Deutsch')
    })
  })

  it('keeps a name the user typed', async () => {
    render(<CreateForm />)
    fireEvent.change(nameInput(), { target: { value: 'Hochdeutsch' } })
    await pick('germ', 'German (Deutsch)')

    await waitFor(() => {
      expect(formValues().code).toBe('de')
    })
    expect(nameInput().value).toBe('Hochdeutsch')
  })
})

describe('LanguageForm, editing a language', () => {
  it('shows the language, which cannot change, and its name', () => {
    render(<EditForm />)
    const language = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Language',
    })
    expect(language.value).toBe('German (de)')
    expect(language.disabled).toBe(true)
    expect(nameInput().value).toBe('Deutsch')
  })
})
