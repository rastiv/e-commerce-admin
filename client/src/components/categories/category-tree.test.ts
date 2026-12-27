import { describe, expect, it } from 'vitest'
import { buildCategoryTree, filterCategoryTree } from './category-tree'
import type { Category } from '@/types/category'

const category = (
  id: number,
  name: string,
  parentId: number | null = null,
): Category => ({
  id,
  name,
  parentId,
  description: null,
  parent: null,
  childCount: 0,
  missingLanguages: [],
  createdAt: '2026-01-05T08:00:00.000Z',
  updatedAt: '2026-01-05T08:00:00.000Z',
})

// In the list's order, by name, with subcategories mixed in
const CATEGORIES = [
  category(2, 'Облекло'),
  category(1, 'Обувки'),
  category(4, 'Тениски', 2),
  category(3, 'Бягане', 1),
  category(5, 'Тенис', 1),
]

const names = (tree: ReturnType<typeof buildCategoryTree>) =>
  tree.map((main) => [main.name, main.children.map((child) => child.name)])

describe('buildCategoryTree', () => {
  it('nests the subcategories under their main categories, keeping the order', () => {
    expect(names(buildCategoryTree(CATEGORIES))).toEqual([
      ['Облекло', ['Тениски']],
      ['Обувки', ['Бягане', 'Тенис']],
    ])
  })
})

describe('filterCategoryTree', () => {
  const tree = buildCategoryTree(CATEGORIES)

  it('keeps the matches with their main categories, ignoring the case of Cyrillic', () => {
    expect(names(filterCategoryTree(tree, 'ТЕНИ', 'bg'))).toEqual([
      ['Облекло', ['Тениски']],
      ['Обувки', ['Тенис']],
    ])
  })

  it('keeps all the subcategories of a main category that matches', () => {
    expect(names(filterCategoryTree(tree, ' обувки ', 'bg'))).toEqual([
      ['Обувки', ['Бягане', 'Тенис']],
    ])
  })

  it('shows the whole tree without a search, and nothing without a match', () => {
    expect(filterCategoryTree(tree, '', 'bg')).toBe(tree)
    expect(filterCategoryTree(tree, 'xyz', 'bg')).toEqual([])
  })
})
