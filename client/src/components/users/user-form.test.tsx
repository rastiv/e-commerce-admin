import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import i18n from '@/lib/i18n'
import { permissionsFor } from '@/lib/roles'
import { Form } from '@/components/ui/form'
import { UserForm } from './user-form'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

const Screen = ({ role }: { role: string }) => {
  const form = useForm({
    defaultValues: {
      email: '',
      firstName: '',
      lastName: '',
      role,
      avatar: '',
      isActive: true,
    },
  })
  return (
    <Form {...form}>
      <UserForm isEditMode userIsActive />
    </Form>
  )
}

describe('UserForm', () => {
  // The API derives the permissions from the role, so the form only shows
  // them, with nothing to remove
  it("lists the role's permissions, read only", () => {
    render(<Screen role="accountant" />)
    const list = screen.getByRole('list', { name: 'Permissions' })

    expect(within(list).getAllByRole('listitem')).toHaveLength(
      permissionsFor('accountant').length,
    )
    expect(within(list).getByText('View dashboard')).toBeTruthy()
    expect(within(list).queryAllByRole('button')).toHaveLength(0)
  })

  it('asks for a role before it lists permissions', () => {
    render(<Screen role="" />)

    expect(screen.queryByRole('list', { name: 'Permissions' })).toBeNull()
    expect(
      screen.getByText('Select a role to see its permissions.'),
    ).toBeTruthy()
  })
})
