import type { InfiniteData } from '@tanstack/react-query'
import type { CategoryPage } from '@/api/categories'
import type { Category } from '@/types/category'

export type LevelData = InfiniteData<CategoryPage, number>

// The categories of the pages loaded so far, in their order
export const loadedCategories = (data: LevelData | undefined) =>
  data?.pages.flatMap((page) => page.data) ?? []

// The pages after a category moves just before or just after another, as
// the API will send them, or undefined when nothing moves. Each page keeps
// its length, so the next one still starts where it did.
export const moveInPages = (
  data: LevelData,
  id: number,
  place: { beforeId: number } | { afterId: number },
): LevelData | undefined => {
  const list = loadedCategories(data)
  const moving = list.find((category) => category.id === id)
  const targetId = 'beforeId' in place ? place.beforeId : place.afterId
  if (!moving || moving.id === targetId) return undefined

  const rest = list.filter((category) => category.id !== id)
  const targetIndex = rest.findIndex((category) => category.id === targetId)
  if (targetIndex === -1) return undefined
  const index = 'beforeId' in place ? targetIndex : targetIndex + 1
  const moved: Array<Category> = [
    ...rest.slice(0, index),
    moving,
    ...rest.slice(index),
  ]
  if (moved.every((category, i) => category.id === list[i].id)) {
    return undefined
  }

  let start = 0
  return {
    ...data,
    pages: data.pages.map((page) => {
      const slice = moved.slice(start, start + page.data.length)
      start += page.data.length
      return { ...page, data: slice }
    }),
  }
}
