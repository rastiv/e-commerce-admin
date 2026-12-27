import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DataTable } from './data-table'
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'

// DataTable reads and writes the URL search through the router
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  useSearch: () => ({}),
}))

type Person = { id: number; name: string; email: string }

const people: Array<Person> = [
  { id: 1, name: 'Ann', email: 'ann@example.com' },
  { id: 2, name: 'Bob', email: 'bob@example.com' },
]

const columns: Array<ColumnDef<AppTableFeatures, Person>> = [
  { accessorKey: 'id', header: 'ID', enableHiding: false },
  {
    accessorKey: 'name',
    header: 'Name',
    meta: { columnName: 'Full name', cellClassName: 'name-cell' },
  },
  { accessorKey: 'email', header: 'Email', meta: { columnName: 'Email' } },
]

function renderTable(props: {
  data?: Array<Person>
  hiddenColumns?: Array<string>
}) {
  return render(
    <DataTable
      data={props.data ?? people}
      columns={columns}
      tableName="people"
      routerKey="/people"
      total={props.data?.length ?? people.length}
      hiddenColumns={props.hiddenColumns}
      emptyText="Nothing here"
    />,
  )
}

const headers = () =>
  screen.getAllByRole('columnheader').map((cell) => cell.textContent)

beforeEach(() => {
  // The list screens store the hidden columns before DataTable renders
  window.localStorage.setItem('tableColumns', JSON.stringify({ people: [] }))
})

afterEach(() => {
  window.localStorage.clear()
})

describe('DataTable', () => {
  it('renders a header per column and a row per item', () => {
    renderTable({})
    expect(headers()).toEqual(['ID', 'Name', 'Email'])
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    expect(
      within(rows[0])
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['1', 'Ann', 'ann@example.com'])
  })

  it('applies the cell class from the column meta', () => {
    renderTable({})
    // TableCell merges its own classes with the one from meta
    expect(screen.getByText('Bob').classList.contains('name-cell')).toBe(true)
    expect(screen.getByText('1').classList.contains('name-cell')).toBe(false)
  })

  it('starts with the hidden columns hidden', () => {
    renderTable({ hiddenColumns: ['email'] })
    expect(headers()).toEqual(['ID', 'Name'])
    expect(screen.queryByText('ann@example.com')).toBeNull()
  })

  it('hides a column from the Columns menu, by its meta name', () => {
    renderTable({})
    const trigger = screen.getByRole('button', { name: /columns/i })
    // Base UI opens the menu on click, which Enter on a button becomes in a
    // browser
    fireEvent.click(trigger)

    const items = screen.getAllByRole('menuitemcheckbox')
    // The ID column cannot be hidden, so it is not offered
    expect(items.map((item) => item.textContent)).toEqual([
      'Full name',
      'Email',
    ])

    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Email' }))
    expect(headers()).toEqual(['ID', 'Name'])
    expect(
      JSON.parse(window.localStorage.getItem('tableColumns') ?? '{}'),
    ).toEqual({ people: ['email'] })
    // The menu stays open, so several columns can be toggled in a row
    expect(
      screen
        .getByRole('menuitemcheckbox', { name: 'Email' })
        .getAttribute('aria-checked'),
    ).toBe('false')
  })

  it('shows the empty text when there is no data', () => {
    renderTable({ data: [] })
    expect(screen.getByText('Nothing here')).toBeTruthy()
  })
})
