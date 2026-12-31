import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import i18n from '@/lib/i18n'
import { Form } from '@/components/ui/form'
import { CMSelect } from './cm-select'
import { TableSortGroup } from './table-sort-group'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

const ROLES = [
  { value: 'manager', label: 'Manager' },
  { value: 'accountant', label: 'Accountant' },
]

let formValues: () => { role: string }

const RoleForm = ({
  role,
  disabled = false,
}: {
  role: string
  disabled?: boolean
}) => {
  const form = useForm({ defaultValues: { role } })
  formValues = form.getValues
  return (
    <Form {...form}>
      <CMSelect
        inputName="role"
        label="Role"
        placeholder="Select role"
        data={ROLES}
        disabled={disabled}
      />
    </Form>
  )
}

const trigger = () => screen.getByRole('combobox', { name: 'Role' })

// A mouse click on an option, as a browser sends it. Base UI ignores a
// click with no pointerdown on the option, which guards against releasing
// the button over the popup that has just opened.
const choose = async (name: string) => {
  const option = await screen.findByRole('option', { name })
  fireEvent.pointerDown(option, { pointerType: 'mouse' })
  fireEvent.click(option, { detail: 1 })
}

describe('CMSelect', () => {
  // The form keeps '' for no choice, which Base UI takes as null
  it('shows the placeholder when nothing is chosen', () => {
    render(<RoleForm role="" />)
    expect(trigger().textContent).toBe('Select role')
  })

  // Base UI shows the value itself unless it gets the items
  it('shows the label of the chosen value', () => {
    render(<RoleForm role="accountant" />)
    expect(trigger().textContent).toBe('Accountant')
  })

  it('sets the form value from the chosen option', async () => {
    render(<RoleForm role="" />)
    fireEvent.click(trigger())
    await choose('Manager')

    await waitFor(() => {
      expect(trigger().textContent).toBe('Manager')
    })
    expect(formValues().role).toBe('manager')
  })

  it('stays closed when disabled', () => {
    render(<RoleForm role="accountant" disabled />)
    fireEvent.click(trigger())
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })
})

describe('TableSortGroup', () => {
  it('shows the column name and sorts by the chosen column', async () => {
    const onChange = vi.fn()
    render(
      <TableSortGroup
        sortableColumns={{ name: 'Full name', email: 'Email' }}
        values={{ sort: 'name', order: 'asc' }}
        onChange={onChange}
      />,
    )
    const select = screen.getByRole('combobox')
    expect(select.textContent).toBe('Full name')

    fireEvent.click(select)
    await choose('Email')
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith({ sort: 'email', order: 'asc' })
    })
  })
})
