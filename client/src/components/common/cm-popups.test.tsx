import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import i18n from '@/lib/i18n'
import { Form } from '@/components/ui/form'
import { CMAvatarPicker } from './cm-avatar-picker'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

const AVATARS = [
  { value: 'avatar-1', label: 'Avatar 1' },
  { value: 'avatar-2', label: 'Avatar 2' },
]

const AvatarForm = ({ disabled = false }: { disabled?: boolean }) => {
  const form = useForm({ defaultValues: { avatar: 'avatar-1' } })
  return (
    <Form {...form}>
      <CMAvatarPicker
        inputName="avatar"
        label="Avatar"
        data={AVATARS}
        disabled={disabled}
      />
    </Form>
  )
}

// The avatars in the open popover, each a toggle button named by its label
const avatarButtons = () =>
  screen.findAllByRole('button', { name: /^Avatar \d$/ })

describe('CMAvatarPicker', () => {
  // The popover's trigger renders the button, which FormControl ties to
  // its label
  it('opens the avatars and closes with Escape', async () => {
    render(<AvatarForm />)
    const trigger = screen.getByRole('select', { name: 'Avatar' })
    expect(trigger.textContent).toContain('Avatar 1')

    fireEvent.click(trigger)
    expect(await avatarButtons()).toHaveLength(2)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('stays closed when disabled', () => {
    render(<AvatarForm disabled />)
    const trigger = screen.getByRole('select', { name: 'Avatar' })
    expect((trigger as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(trigger)
    expect(screen.queryByRole('button', { name: 'Avatar 2' })).toBeNull()
  })

  // Pressing the chosen avatar again clears the choice, as before
  it('picks an avatar and clears it', async () => {
    render(<AvatarForm />)
    const trigger = screen.getByRole('select', { name: 'Avatar' })
    fireEvent.click(trigger)

    const second = await screen.findByRole('button', { name: 'Avatar 2' })
    expect(second.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(second)
    expect(second.getAttribute('aria-pressed')).toBe('true')
    expect(trigger.textContent).toContain('Avatar 2')

    fireEvent.click(second)
    expect(second.getAttribute('aria-pressed')).toBe('false')
    expect(trigger.textContent).toContain('Select avatar...')
  })
})
