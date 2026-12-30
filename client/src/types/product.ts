import type { Audience } from 'shopdesk-shared/audiences'
import type { Color } from 'shopdesk-shared/colors'

type Named = { id: number; name: string }

// One color and size of a product, with what is in stock. A product that
// comes in no colors or no sizes has null there.
export type ProductVariant = {
  id: number
  color: Color | null
  size: string | null
  sku: string
  stock: number
}

// An image of a product, in one of its colors, or of the whole product when
// the color is null. The API takes the key and gives the address.
export type ProductImage = {
  key: string
  url: string
  color: Color | null
}

// A product as a list sends it, with its names in the language asked for,
// or else in the default language
export type Product = {
  id: number
  name: string
  description: string | null
  // The main category, and the subcategories of any main category
  category: Named
  subcategories: Array<Named>
  brand: Named
  audience: Audience
  // In euro cents, the same for every variant
  price: number
  isActive: boolean
  // The sum over the variants
  stock: number
  // Color by color, each in the order of the sizes
  variants: Array<ProductVariant>
  // In their order, the main one first
  images: Array<ProductImage>
  // The codes of the active languages it has no translation in
  missingLanguages: Array<string>
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
}

// A product's name and description in one language. A missing description
// is null.
export type ProductTranslation = { name: string; description: string | null }

// One product, with all its translations by language, for the edit form
export type ProductDetails = Product & {
  translations: Record<string, ProductTranslation>
}

// What the API takes to create or change a product. In a change, null
// removes a language's translation, a language left out keeps its own, a
// variant without an id is new, and one left out is deleted.
export type ProductBody = {
  translations: Record<string, ProductTranslation | null>
  categoryId: number
  subcategoryIds: Array<number>
  brandId: number
  audience: Audience
  price: number
  isActive: boolean
  variants: Array<
    Omit<ProductVariant, 'id'> & { id?: number; loadedStock?: number }
  >
  images: Array<Omit<ProductImage, 'url'>>
}
