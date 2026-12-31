import * as z from 'zod'
import {
  categoryMoveBody,
  createCategoryBody,
  updateCategoryBody,
} from '../src/categories/fields'
import { listQuery } from '../src/categories/list'
import { langQuery } from '../src/lib/fields'
import { id, listOf, missingLanguages, moment, translations } from './schemas'
import type { RouteDocs } from './route'

const common = {
  id,
  parentId: id.nullable().describe('`null` for a main category'),
  position: z
    .number()
    .int()
    .describe('Its place in its level. Only the order counts, not the gaps.'),
  name: z.string(),
  description: z.string().nullable(),
  parent: z.strictObject({ id, name: z.string() }).nullable(),
  childCount: z.number().int().describe('How many subcategories it has'),
  missingLanguages,
  createdAt: moment,
  updatedAt: moment,
}

const listItem = z.strictObject(common).meta({ id: 'CategoryListItem' })
const category = z
  .strictObject({ ...common, translations })
  .meta({ id: 'Category' })

const tag = 'Categories'

export const categoryDocs: RouteDocs = {
  'GET /api/categories': {
    tag,
    summary: 'List categories',
    description:
      'Main categories and their subcategories, in two levels. `q` searches the name in the language that is shown.',
    query: listQuery,
    status: 200,
    response: listOf(listItem),
  },
  'GET /api/categories/:id': {
    tag,
    summary: 'Get a category',
    query: langQuery,
    status: 200,
    response: z.strictObject({ category }),
  },
  'POST /api/categories': {
    tag,
    summary: 'Add a category',
    description:
      'It goes last in its level. The parent must be a main category, and the translation in the default language is required. A name is unique under its parent in each language, whatever its case.',
    body: createCategoryBody,
    example: {
      parentId: 1,
      translations: {
        en: { name: 'Orienteering', description: 'Grip for any ground' },
        bg: { name: 'Ориентиране' },
      },
    },
    status: 201,
    response: z.strictObject({ category }),
    errors: ['name_taken'],
  },
  'PATCH /api/categories/:id': {
    tag,
    summary: 'Edit a category',
    description:
      'Only the sent fields and languages change. `null` removes a translation, except the one in the default language. With another parent, the category goes last there.',
    body: updateCategoryBody,
    exampleId: 6,
    example: { translations: { bg: { name: 'Бягане по шосе' } } },
    status: 200,
    response: z.strictObject({ category }),
    errors: ['name_taken', 'has_children', 'has_products'],
  },
  'POST /api/categories/:id/move': {
    tag,
    summary: 'Move a category within its level',
    description:
      'Just before or just after another category of the same level: send one of the two.',
    body: categoryMoveBody,
    exampleId: 3,
    example: { beforeId: 1 },
    status: 204,
  },
  'DELETE /api/categories/:id': {
    tag,
    summary: 'Delete a category',
    description: 'Only one without subcategories and products.',
    status: 204,
    errors: ['has_children', 'has_products'],
  },
}
