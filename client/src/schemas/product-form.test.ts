import { describe, expect, it } from 'vitest'
import {
  parsePrice,
  productFormSchema,
  toProductBody,
  toProductFormValues,
} from './product-form'
import type { ProductFormType } from './product-form'
import type { CatalogLanguage } from '@/types/language'
import type { ProductDetails } from '@/types/product'

const LANGUAGES = ['en', 'bg'].map((code, position) => ({
  code,
  position,
})) as Array<CatalogLanguage>

const PRODUCT: ProductDetails = {
  id: 1,
  name: 'Tempo',
  description: null,
  category: { id: 1, name: 'Shoes' },
  subcategories: [{ id: 6, name: 'Running' }],
  brand: { id: 2, name: 'Swiftmark' },
  audience: 'men',
  price: 12990,
  isActive: true,
  stock: 12,
  variants: [
    { id: 1, color: 'red', size: '42', sku: 'T-RED-42', stock: 12 },
    { id: 2, color: 'red', size: '43', sku: 'T-RED-43', stock: 0 },
  ],
  images: [
    { key: 'demo/a.svg', url: '/demo/a.svg', color: 'red' },
    { key: 'demo/b.svg', url: '/demo/b.svg', color: null },
  ],
  missingLanguages: [],
  createdAt: '2026-05-01T10:00:00.000Z',
  updatedAt: '2026-05-01T10:00:00.000Z',
  translations: {
    en: { name: 'Tempo', description: null },
    bg: { name: 'Темпо', description: 'Леки' },
  },
}

const values = (extra: Partial<ProductFormType> = {}): ProductFormType => ({
  ...toProductFormValues(LANGUAGES, PRODUCT),
  ...extra,
})

// The paths of the errors, with their messages
const errorsOf = (input: ProductFormType) => {
  const result = productFormSchema('en').safeParse(input)
  return Object.fromEntries(
    (result.error?.issues ?? []).map(({ path, message }) => [
      path.join('.'),
      message,
    ]),
  )
}

const variant = (extra: Partial<ProductFormType['variants'][number]>) => ({
  color: null,
  size: null,
  sku: 'ABC',
  stock: '1',
  ...extra,
})

describe('parsePrice', () => {
  it('reads euros in whole cents, with a point or a comma', () => {
    expect(parsePrice('19.99')).toBe(1999)
    expect(parsePrice('49,9')).toBe(4990)
    expect(parsePrice(' 8 ')).toBe(800)
    expect(parsePrice('100000')).toBe(10_000_000)
  })

  it('refuses what is not a price', () => {
    for (const text of ['', '-1', '1.999', '1 000', 'abc', '100000.01']) {
      expect(parsePrice(text)).toBeNull()
    }
  })
})

describe('the product form', () => {
  it('sends an unchanged product as it is', () => {
    expect(errorsOf(values())).toEqual({})
    expect(toProductBody(values(), PRODUCT.translations)).toEqual({
      translations: PRODUCT.translations,
      categoryId: 1,
      subcategoryIds: [6],
      brandId: 2,
      audience: 'men',
      price: 12990,
      isActive: true,
      variants: PRODUCT.variants,
      images: PRODUCT.images.map(({ key, color }) => ({ key, color })),
    })
    expect(values().baseSku).toBe('T')
  })

  it('asks for what an empty form lacks', () => {
    expect(errorsOf(toProductFormValues(LANGUAGES))).toEqual({
      'translations.en.name': 'validation.required',
      categoryId: 'validation.required',
      brandId: 'validation.required',
      audience: 'validation.required',
      price: 'validation.required',
      baseSku: 'validation.required',
    })
  })

  it('checks each SKU and stock', () => {
    const variants = [
      variant({ sku: 'abc', stock: '-1' }),
      variant({ sku: 'ABC', stock: '1.5' }),
      variant({ sku: 'АБВ', stock: '100001' }),
      variant({ sku: '' }),
    ]
    expect(errorsOf(values({ variants }))).toEqual({
      'variants.0.stock': 'validation.stock',
      'variants.1.sku': 'validation.skuRepeated',
      'variants.1.stock': 'validation.stock',
      'variants.2.sku': 'validation.sku',
      'variants.2.stock': 'validation.stock',
      'variants.3.sku': 'validation.required',
    })
  })

  it('counts the text of a description without its tags', () => {
    const describeAs = (description: string) =>
      errorsOf(values({ translations: { en: { name: 'Tempo', description } } }))
    expect(describeAs(`<p><strong>${'a'.repeat(2000)}</strong></p>`)).toEqual(
      {},
    )
    expect(describeAs(`<p>${'a'.repeat(2001)}</p>`)).toEqual({
      'translations.en.description': 'validation.tooLong',
    })
  })

  it('allows at most 200 variants', () => {
    const variants = Array.from({ length: 201 }, (_, index) =>
      variant({ size: String(index), sku: `SKU-${index}` }),
    )
    expect(errorsOf(values({ variants }))).toEqual({
      variants: 'validation.tooManyVariants',
    })
  })
})
