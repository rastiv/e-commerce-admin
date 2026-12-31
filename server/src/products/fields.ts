import * as z from 'zod'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { COLOR_IDS } from 'shopdesk-shared/colors'
import { MAX_IMAGES } from 'shopdesk-shared/images'
import { MAX_DESCRIPTION_LENGTH } from 'shopdesk-shared/rich-text'
import { cents, languageCode, translationsExample } from '../lib/fields'
import { cleanRichText, textOf } from '../lib/rich-text'

// The rules for product data that the API accepts. Unknown keys are
// dropped.

const id = z.number().int().positive()

// A product's name and description in one language. An empty or missing
// description is stored as NULL, and the app shows the default language's.
// The description is HTML, kept to the formatting the editor offers.
const productTranslation = z.object({
  name: z.string().trim().min(2).max(150),
  description: z
    .string()
    // With the tags, so that not too much is cleaned
    .max(20_000)
    .nullish()
    .transform((value) => {
      const html = value ? cleanRichText(value) : ''
      return textOf(html).trim() ? html : null
    })
    .refine((html) => !html || textOf(html).length <= MAX_DESCRIPTION_LENGTH),
})

const productVariant = z.object({
  id: id.optional().describe('The variant to change. Without it, a new one.'),
  // Missing for a product that comes in no colors
  color: z
    .enum(COLOR_IDS)
    .nullish()
    .transform((value) => value ?? null),
  // Empty or missing for a product that comes in no sizes
  size: z
    .string()
    .trim()
    .max(20)
    .nullish()
    .transform((value) => (value ? value : null)),
  // Stored in upper case, so the unique index also ignores case
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .min(3)
    .max(40)
    .regex(/^[A-Z0-9][A-Z0-9._-]*$/)
    .meta({
      description: 'Letters of any case, stored in upper case',
      examples: ['HOP-0001-BLACK-42'],
    }),
  stock: z.number().int().min(0).max(100_000),
  loadedStock: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe(
      'The stock when it was loaded. With it, only the difference is saved, so what was sold in the meantime stays sold.',
    ),
})

// Every variant of a product, in the order the colors and sizes show
const variants = z
  .array(productVariant)
  .min(1)
  .max(200)
  .superRefine((list, context) => {
    const refuse = (index: number, key: string) =>
      context.addIssue({ code: 'custom', path: [index, key] })
    // The variants all have a color or none has, and the same for sizes
    const hasColors = list.some((variant) => variant.color !== null)
    const hasSizes = list.some((variant) => variant.size !== null)
    const ids = new Set<number>()
    const skus = new Set<string>()
    const combinations = new Set<string>()

    list.forEach(({ id: variantId, color, size, sku }, index) => {
      if (hasColors && color === null) refuse(index, 'color')
      if (hasSizes && size === null) refuse(index, 'size')
      // Each color and size once
      const combination = `${color ?? ''}/${size?.toLowerCase() ?? ''}`
      if (combinations.has(combination)) {
        refuse(index, hasSizes ? 'size' : 'color')
      }
      combinations.add(combination)
      if (skus.has(sku)) refuse(index, 'sku')
      skus.add(sku)
      if (variantId !== undefined) {
        if (ids.has(variantId)) refuse(index, 'id')
        ids.add(variantId)
      }
    })
  })

// Every image of a product, in their order
const images = z
  .array(
    z.object({
      // As the upload or the product gave it. The route checks that the file
      // exists.
      key: z.string().max(100),
      color: z
        .enum(COLOR_IDS)
        .nullish()
        .transform((value) => value ?? null),
    }),
  )
  .max(MAX_IMAGES)
  .superRefine((list, context) => {
    list.forEach(({ key }, index) => {
      if (list.findIndex((image) => image.key === key) !== index) {
        context.addIssue({ code: 'custom', path: [index, 'key'] })
      }
    })
  })

const fields = {
  // The route checks both
  categoryId: id.describe('A main category'),
  subcategoryIds: z
    .array(id)
    .max(10)
    .transform((ids) => [...new Set(ids)])
    .describe('Of any main category'),
  brandId: id,
  audience: z.enum(AUDIENCE_IDS),
  // In euro cents
  price: cents,
  isActive: z.boolean(),
  variants,
  images,
}

// The default language is required in translations, which the route checks
export const createProductBody = z.object({
  ...fields,
  subcategoryIds: fields.subcategoryIds.default([]),
  isActive: fields.isActive.default(true),
  images: fields.images.default([]),
  translations: z
    .record(languageCode, productTranslation)
    .meta(translationsExample),
})

// Only the sent keys change. In translations, a language that is left out
// keeps its translation, and null removes it, except for the default one.
// The subcategories, the variants and the images are sent whole: one that
// is left out is deleted.
export const updateProductBody = z.object({
  ...z.object(fields).partial().shape,
  translations: z
    .record(languageCode, productTranslation.nullable())
    .optional()
    .meta(translationsExample),
})
