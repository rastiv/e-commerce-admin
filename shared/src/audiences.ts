// Who a product is for, as ids. The client translates them, and the
// database and the API accept only these.
export const AUDIENCE_IDS = ['men', 'women', 'unisex', 'kids'] as const

export type Audience = (typeof AUDIENCE_IDS)[number]
