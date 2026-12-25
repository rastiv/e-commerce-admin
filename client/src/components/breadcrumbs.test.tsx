import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/lib/i18n'
import { Breadcrumbs } from './breadcrumbs'
import type { Crumb } from './breadcrumbs'

// Each match carries the loader data of one route, as the router gives it
const matches: Array<{ loaderData?: { crumbs?: Array<Crumb> } }> = [
  { loaderData: { crumbs: [{ pathname: '/', labelKey: 'nav.home' }] } },
  // A route without a loader, and one whose loader returns no crumbs
  {},
  { loaderData: {} },
  {
    loaderData: {
      crumbs: [
        { pathname: '/users', labelKey: 'nav.users' },
        { pathname: '/users/1', label: 'Ann Smith' },
      ],
    },
  },
]

vi.mock('@tanstack/react-router', () => ({
  useMatches: () => matches,
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

afterEach(async () => {
  await i18n.changeLanguage('en')
})

function labels() {
  return screen.getAllByRole('listitem').map((item) => item.textContent)
}

describe('Breadcrumbs', () => {
  it('translates the keys and shows the labels from the data as they are', () => {
    render(<Breadcrumbs />)
    expect(labels()).toEqual(['Home', 'Users', 'Ann Smith'])
  })

  it('follows a change of language', async () => {
    render(<Breadcrumbs />)
    await act(async () => {
      await i18n.changeLanguage('bg')
    })
    expect(labels()).toEqual(['Начало', 'Потребители', 'Ann Smith'])
  })
})
