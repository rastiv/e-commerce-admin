// A category's name and description in one language. A missing
// description is null.
export type CategoryTranslation = {
  name: string
  description: string | null
}

// A category as a list sends it, with its name and description in the
// language asked for, or else in the default language
export type Category = {
  id: number
  // null for a main category
  parentId: number | null
  // The order among the categories of the same parent
  position: number
  name: string
  description: string | null
  parent: { id: number; name: string } | null
  // How many subcategories it has
  childCount: number
  // The codes of the active languages it has no translation in
  missingLanguages: Array<string>
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
}

// One category, with all its translations by language, for the edit form
export type CategoryDetails = Category & {
  translations: Record<string, CategoryTranslation>
}

// What the API takes to create or change a category. In a change, null
// removes a language's translation, and a language left out keeps its own.
export type CategoryBody = {
  parentId: number | null
  translations: Record<string, CategoryTranslation | null>
}
