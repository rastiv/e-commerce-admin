import { beforeEach, describe, expect, it } from 'vitest'
import { lastListSearch, rememberList } from './last-list'

const search = { status: 'completed', _page: 3 }

beforeEach(() => localStorage.clear())

describe('the last list', () => {
  it('stays while the user opens its items', () => {
    rememberList('/orders', search)
    rememberList('/orders/7', {})
    rememberList('/orders/create', {})
    expect(lastListSearch('/orders')).toEqual(search)
  })

  it('is forgotten once another one is opened', () => {
    rememberList('/orders', search)
    rememberList('/products', {})
    expect(lastListSearch('/orders')).toEqual({})
  })

  it('is empty when nothing readable is stored', () => {
    expect(lastListSearch('/orders')).toEqual({})
    localStorage.setItem('tableState', '{')
    expect(lastListSearch('/orders')).toEqual({})
  })
})
