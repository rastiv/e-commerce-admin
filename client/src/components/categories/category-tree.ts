import type { Category } from '@/types/category'

// A main category with its subcategories
export type CategoryNode = Category & { children: Array<Category> }

// Two levels, in the order of the list: the main categories, each with its
// subcategories
export const buildCategoryTree = (
  categories: Array<Category>,
): Array<CategoryNode> => {
  const mains = categories
    .filter((category) => category.parentId === null)
    .map((category) => ({ ...category, children: [] as Array<Category> }))
  const byId = new Map(mains.map((main) => [main.id, main]))
  for (const category of categories) {
    if (category.parentId !== null) {
      byId.get(category.parentId)?.children.push(category)
    }
  }
  return mains
}

// The list after a level gets a new order, as the API will send it: each
// level by position, then by id
export const reorderLevel = (
  categories: Array<Category>,
  ids: Array<number>,
): Array<Category> =>
  categories
    .map((category) => {
      const position = ids.indexOf(category.id)
      return position === -1 ? category : { ...category, position }
    })
    .sort((a, b) => a.position - b.position || a.id - b.id)

// The categories whose name has the text, whatever its case, with their
// main categories. A main category that matches keeps all its
// subcategories, so they show in their place.
export const filterCategoryTree = (
  tree: Array<CategoryNode>,
  query: string,
  locale: string,
): Array<CategoryNode> => {
  const text = query.trim().toLocaleLowerCase(locale)
  if (!text) return tree
  const matches = (category: Category) =>
    category.name.toLocaleLowerCase(locale).includes(text)
  return tree.flatMap((main) => {
    if (matches(main)) return [main]
    const children = main.children.filter(matches)
    return children.length ? [{ ...main, children }] : []
  })
}
