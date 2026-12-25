import { act, fireEvent, render, screen } from '@testing-library/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import * as z from 'zod'
import { CMInput } from '@/components/common/cm-input'
import i18n, { translationKey } from '@/lib/i18n'
import { Form } from './form'

const schema = z.object({
  email: z.email(translationKey('validation.email')),
  // A message that is not a translation key
  name: z.string().min(1, 'Plain text'),
})

function TestForm() {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: 'not-an-email', name: '' },
  })
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(() => {})}>
        <CMInput label="Email" inputName="email" />
        <CMInput label="Name" inputName="name" />
        <button type="submit">Send</button>
      </form>
    </Form>
  )
}

// The form validates asynchronously, so the tests wait for the message
function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('FormMessage', () => {
  it('translates a message that is a translation key', async () => {
    render(<TestForm />)
    submit()
    expect(await screen.findByText('Invalid email address')).toBeTruthy()
  })

  it('shows a message that is not a key as it is', async () => {
    render(<TestForm />)
    submit()
    expect(await screen.findByText('Plain text')).toBeTruthy()
  })

  it('switches a shown message to the new language', async () => {
    render(<TestForm />)
    submit()
    await screen.findByText('Invalid email address')
    await act(async () => {
      await i18n.changeLanguage('bg')
    })
    expect(screen.getByText('Невалиден имейл адрес')).toBeTruthy()
  })
})
