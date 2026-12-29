import * as z from 'zod'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { getBaseSku } from '@/components/products/base-sku'
import { COLOR_IDS } from '@/lib/colors'
import { translationKey } from '@/lib/i18n'
import { MAX_DESCRIPTION_LENGTH } from '@/lib/rich-text'
import {
  checkTranslations,
  toTranslationValues,
  toTranslationsBody,
  translationsSchema,
} from './translations'
import type { Audience } from 'shopdesk-shared/audiences'
import type { CatalogLanguage } from '@/types/language'
import type { ProductBody, ProductDetails } from '@/types/product'

// The same rules as the API's, in server/src/products/fields.ts, checked
// first here to show the messages next to the fields

export const MAX_SUBCATEGORIES = 10
export const MAX_VARIANTS = 200
const MAX_PRICE = 10_000_000
const MAX_STOCK = 100_000

// Euros as typed, with a point or a comma, in whole cents. null for a text
// that is not a price. The digits are read one part at a time, as
// 19.99 * 100 is not a whole number.
export const parsePrice = (text: string): number | null => {
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  const [, euros, rest = ''] = match
  const cents = Number(euros) * 100 + Number(rest.padEnd(2, '0'))
  return cents <= MAX_PRICE ? cents : null
}

export const isStock = (text: string): boolean =>
  /^\d{1,6}$/.test(text.trim()) && Number(text) <= MAX_STOCK

const variant = z.object({
  id: z.number().optional(),
  color: z.enum(COLOR_IDS).nullable(),
  size: z.string().nullable(),
  sku: z.string().trim(),
  stock: z.string().trim(),
})

export const productFormSchema = (defaultLanguage: string) =>
  z
    .object({
      translations: translationsSchema({
        name: 150,
        description: MAX_DESCRIPTION_LENGTH,
        isHtml: true,
      }),
      // null and '' until one is chosen
      categoryId: z.number().nullable(),
      subcategories: z.array(z.object({ id: z.number(), name: z.string() })),
      brandId: z.number().nullable(),
      audience: z.enum(['', ...AUDIENCE_IDS]),
      // In euros, as typed
      price: z.string().trim(),
      isActive: z.boolean(),
      // What the SKUs start with. Only the form knows it: the API keeps
      // whole SKUs.
      baseSku: z.string().trim(),
      variants: z.array(variant),
      images: z.array(
        z.object({
          key: z.string(),
          url: z.string(),
          color: z.enum(COLOR_IDS).nullable(),
        }),
      ),
    })
    .superRefine((values, ctx) => {
      checkTranslations(values.translations, defaultLanguage, ctx)

      const refuse = (
        path: Array<string | number>,
        message: ReturnType<typeof translationKey>,
      ) => ctx.addIssue({ code: 'custom', path, message })

      if (values.categoryId === null) {
        refuse(['categoryId'], translationKey('validation.required'))
      }
      if (values.brandId === null) {
        refuse(['brandId'], translationKey('validation.required'))
      }
      if (values.audience === '') {
        refuse(['audience'], translationKey('validation.required'))
      }
      if (values.price === '') {
        refuse(['price'], translationKey('validation.required'))
      } else if (parsePrice(values.price) === null) {
        refuse(['price'], translationKey('validation.price'))
      }

      const { variants, baseSku } = values
      if (variants.length > MAX_VARIANTS) {
        refuse(['variants'], translationKey('validation.tooManyVariants'))
      }
      // With no base, one message there instead of one for each SKU
      const missing = variants.some(({ sku }) => sku === '')
      if (missing && !baseSku) {
        refuse(['baseSku'], translationKey('validation.required'))
      }
      const skus = variants.map(({ sku }) => sku.toUpperCase())
      variants.forEach(({ stock }, index) => {
        const sku = skus[index]
        if (sku === '') {
          if (baseSku) {
            refuse(
              ['variants', index, 'sku'],
              translationKey('validation.required'),
            )
          }
        } else if (!/^[A-Z0-9][A-Z0-9._-]{2,39}$/.test(sku)) {
          refuse(['variants', index, 'sku'], translationKey('validation.sku'))
        } else if (skus.indexOf(sku) !== index) {
          refuse(
            ['variants', index, 'sku'],
            translationKey('validation.skuRepeated'),
          )
        }
        if (!isStock(stock)) {
          refuse(
            ['variants', index, 'stock'],
            translationKey('validation.stock'),
          )
        }
      })
    })

export type ProductFormType = z.infer<ReturnType<typeof productFormSchema>>

// The form's values: the product's, or those of an empty form
export const toProductFormValues = (
  languages: Array<CatalogLanguage>,
  product?: ProductDetails,
  // For a new product, whose SKUs start with it
  newBaseSku = '',
): ProductFormType => ({
  translations: toTranslationValues(languages, product?.translations),
  categoryId: product?.category.id ?? null,
  subcategories:
    product?.subcategories.map(({ id, name }) => ({ id, name })) ?? [],
  brandId: product?.brand.id ?? null,
  audience: product?.audience ?? '',
  price: product ? (product.price / 100).toFixed(2) : '',
  isActive: product?.isActive ?? true,
  baseSku: product ? (getBaseSku(product.variants) ?? '') : newBaseSku,
  variants: product?.variants.map(({ id, color, size, sku, stock }) => ({
    id,
    color,
    size,
    sku,
    stock: String(stock),
  })) ?? [{ color: null, size: null, sku: newBaseSku, stock: '0' }],
  images: product?.images ?? [],
})

// What the API takes, from values the schema has passed, given the
// translations the product had
export const toProductBody = (
  values: ProductFormType,
  existing: Record<string, unknown> = {},
): ProductBody => ({
  translations: toTranslationsBody(values.translations, existing),
  categoryId: values.categoryId as number,
  subcategoryIds: values.subcategories.map(({ id }) => id),
  brandId: values.brandId as number,
  audience: values.audience as Audience,
  price: parsePrice(values.price) as number,
  isActive: values.isActive,
  variants: values.variants.map(({ stock, sku, ...rest }) => ({
    ...rest,
    sku: sku.toUpperCase(),
    stock: Number(stock),
  })),
  images: values.images.map(({ key, color }) => ({ key, color })),
})
