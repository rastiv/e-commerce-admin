import { afterEach, describe, expect, it, vi } from 'vitest'
import { useExcludedTableColumns } from './use-excluded-table-columns'

const KEY = 'tableColumns'

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

describe('useExcludedTableColumns', () => {
  it('keeps the choice of each table apart', () => {
    useExcludedTableColumns('brands').set(['url'])
    useExcludedTableColumns('users').set([])
    expect(useExcludedTableColumns('brands', ['id']).get()).toEqual(['url'])
    // Nothing hidden is a choice too
    expect(useExcludedTableColumns('users', ['id']).get()).toEqual([])
    expect(useExcludedTableColumns('orders', ['id']).get()).toEqual(['id'])
  })

  it.each(['{broken', 'null', '[]', '"text"', '{"brands":"url"}'])(
    'starts again from %s',
    (saved) => {
      window.localStorage.setItem(KEY, saved)
      const { get, set } = useExcludedTableColumns('brands', ['id'])
      expect(get()).toEqual(['id'])
      set(['url'])
      expect(get()).toEqual(['url'])
    },
  )

  it('works without the storage of the browser', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Blocked')
    })
    const { get, set } = useExcludedTableColumns('brands', ['id'])
    set(['url'])
    expect(get()).toEqual(['id'])
    expect(warn).toHaveBeenCalled()
  })
})
