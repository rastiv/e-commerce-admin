import { describe, expect, it } from 'vitest'
import { category } from '@/test/fake-categories-api'
import { loadedCategories, moveInPages } from './category-tree'
import type { LevelData } from './category-tree'

// Two pages of a level: A, B, C, then D, E
const DATA: LevelData = {
  pages: [
    {
      data: [category(1, 'A'), category(2, 'B'), category(3, 'C')],
      total: 6,
    },
    { data: [category(4, 'D'), category(5, 'E')], total: 6 },
  ],
  pageParams: [1, 2],
}

const names = (data: LevelData | undefined) =>
  data?.pages.map((page) => page.data.map((item) => item.name).join(''))

describe('loadedCategories', () => {
  it('joins the loaded pages in their order', () => {
    expect(loadedCategories(DATA).map((item) => item.name)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
    ])
    expect(loadedCategories(undefined)).toEqual([])
  })
})

describe('moveInPages', () => {
  it('moves a category before or after another, across pages', () => {
    expect(names(moveInPages(DATA, 5, { beforeId: 2 }))).toEqual(['AEB', 'CD'])
    expect(names(moveInPages(DATA, 1, { afterId: 4 }))).toEqual(['BCD', 'AE'])
  })

  it('keeps each page its length, so the next page starts where it did', () => {
    const moved = moveInPages(DATA, 2, { afterId: 5 })
    expect(moved?.pages.map((page) => page.data.length)).toEqual([3, 2])
    expect(moved?.pageParams).toEqual([1, 2])
  })

  it('gives nothing for a move that keeps the order or cannot be made', () => {
    expect(moveInPages(DATA, 2, { afterId: 1 })).toBeUndefined()
    expect(moveInPages(DATA, 2, { beforeId: 3 })).toBeUndefined()
    expect(moveInPages(DATA, 2, { beforeId: 2 })).toBeUndefined()
    expect(moveInPages(DATA, 9, { beforeId: 1 })).toBeUndefined()
    expect(moveInPages(DATA, 1, { beforeId: 9 })).toBeUndefined()
  })
})
