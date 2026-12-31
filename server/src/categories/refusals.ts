// Why a category cannot be saved, moved or deleted. The route turns it into a
// response.
export type CategoryRefusal =
  | { error: 'not_found' }
  | { error: 'invalid_request'; fields: Array<string> }
  | { error: 'name_taken' }
  // One with subcategories can be neither deleted nor moved under another one,
  // which would make a third level
  | { error: 'has_children' }
  // One with products can be neither deleted nor change its level
  | { error: 'has_products'; count: number }
