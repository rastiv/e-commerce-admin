import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/lib/i18n'
import { TablePagination } from './table-pagination'

afterEach(async () => {
  await i18n.changeLanguage('en')
})

function renderPagination(total: number) {
  return render(
    <TablePagination page={2} limit={10} total={total} onChange={() => {}} />,
  )
}

describe('TablePagination', () => {
  it('uses the singular and the plural form of the item count', () => {
    const { unmount } = renderPagination(1)
    expect(screen.getByText('1 item')).toBeTruthy()
    unmount()

    renderPagination(25)
    expect(screen.getByText('25 items')).toBeTruthy()
    expect(screen.getByText('Page 2 of 3')).toBeTruthy()
  })

  it('follows a change of language', async () => {
    renderPagination(25)
    await act(async () => {
      await i18n.changeLanguage('bg')
    })
    expect(screen.getByText('25 записа')).toBeTruthy()
    expect(screen.getByText('Страница 2 от 3')).toBeTruthy()
  })
})
