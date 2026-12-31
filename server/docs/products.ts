import * as z from 'zod'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { COLOR_IDS } from 'shopdesk-shared/colors'
import { IMAGE_TYPES } from 'shopdesk-shared/images'
import { langQuery } from '../src/lib/fields'
import { MAX_UPLOADS_PER_DAY } from '../src/lib/images'
import { createProductBody, updateProductBody } from '../src/products/fields'
import { listQuery } from '../src/products/list'
import {
  cents,
  id,
  listOf,
  missingLanguages,
  moment,
  translations,
} from './schemas'
import type { RouteDocs } from './route'

const named = z.strictObject({ id, name: z.string() })

const variant = z
  .strictObject({
    id,
    color: z.enum(COLOR_IDS).nullable(),
    size: z.string().nullable(),
    sku: z.string(),
    stock: z.number().int(),
  })
  .meta({ id: 'ProductVariant' })

const upload = {
  key: z.string().describe('Send it back with the product'),
  url: z.string().describe('The address of the file, on this site'),
}

const image = z
  .strictObject({
    ...upload,
    color: z
      .enum(COLOR_IDS)
      .nullable()
      .describe('`null` for an image of the whole product'),
  })
  .meta({ id: 'ProductImage' })

const common = {
  id,
  name: z.string(),
  description: z
    .string()
    .nullable()
    .describe('HTML with a few tags for formatting'),
  category: named.describe('A main category'),
  subcategories: z.array(named).describe('Of any main category'),
  brand: named,
  audience: z.enum(AUDIENCE_IDS),
  price: cents.describe('The same for every variant, in the shop’s currency'),
  isActive: z.boolean(),
  stock: z.number().int().describe('Over all the variants'),
  variants: z.array(variant).describe('One for each color and size'),
  images: z.array(image).describe('In their order, the main one first'),
  missingLanguages,
  createdAt: moment,
  updatedAt: moment,
}

const listItem = z.strictObject(common).meta({ id: 'ProductListItem' })
const product = z
  .strictObject({ ...common, translations })
  .meta({ id: 'Product' })

const tag = 'Products'

export const productDocs: RouteDocs = {
  'GET /api/products': {
    tag,
    summary: 'List products',
    description:
      '`q` searches the name, in the language that is shown, and the SKUs.',
    query: listQuery,
    status: 200,
    response: listOf(listItem),
  },
  'GET /api/products/:id': {
    tag,
    summary: 'Get a product',
    query: langQuery,
    status: 200,
    response: z.strictObject({ product }),
  },
  'POST /api/products': {
    tag,
    summary: 'Add a product',
    description:
      'The translation in the default language is required. Either every variant has a color or none has, and the same goes for sizes. A SKU is unique in the shop, whatever its case. A description keeps only the tags for formatting that the editor offers.',
    body: createProductBody,
    example: {
      categoryId: 1,
      subcategoryIds: [6],
      brandId: 1,
      audience: 'unisex',
      price: 8990,
      variants: [
        { color: 'black', size: '42', sku: 'EXAMPLE-BLACK-42', stock: 12 },
        { color: 'black', size: '43', sku: 'EXAMPLE-BLACK-43', stock: 8 },
      ],
      translations: {
        en: {
          name: 'Example running shoes',
          description: '<p>Light, for <strong>every day</strong>.</p>',
        },
        bg: { name: 'Примерни обувки за бягане' },
      },
    },
    status: 201,
    response: z.strictObject({ product }),
    errors: ['sku_taken'],
  },
  'PATCH /api/products/:id': {
    tag,
    summary: 'Edit a product',
    description:
      'Only the sent fields and languages change, and `null` removes a translation. The subcategories, the variants and the images are sent whole: a variant with its `id` is changed, one without is new, and one left out is deleted.',
    body: updateProductBody,
    exampleId: 1,
    example: { price: 5990 },
    status: 200,
    response: z.strictObject({ product }),
    errors: ['sku_taken'],
  },
  'DELETE /api/products/:id': {
    tag,
    summary: 'Delete a product',
    description: 'Orders keep their copy of what was bought.',
    status: 204,
  },
  'POST /api/products/images': {
    tag,
    summary: 'Upload an image',
    description: `The body is the file itself, up to 2 MB, and its first bytes tell what it is. All visitors together may upload ${MAX_UPLOADS_PER_DAY} a day. The image shows once a product is saved with its \`key\`.`,
    bodyTypes: IMAGE_TYPES,
    status: 201,
    response: z.strictObject({ image: z.strictObject(upload) }),
    errors: ['payload_too_large', 'unsupported_image', 'upload_limit'],
  },
  'GET /api/images/:file': {
    tag,
    summary: 'Get an uploaded image',
    description:
      'As the `url` of an image gives it. The images of the demo products are static files, and not here.',
    status: 200,
    responseTypes: IMAGE_TYPES,
  },
}
