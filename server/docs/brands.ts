import * as z from 'zod'
import { createBody, listQuery, updateBody } from '../src/routes/brands'
import { id, listOf, moment } from './schemas'
import type { RouteDocs } from './route'

const brand = z
  .strictObject({
    id,
    name: z.string(),
    url: z.string().nullable().describe('The website of the brand'),
    description: z.string().nullable(),
    createdAt: moment,
    updatedAt: moment,
  })
  .meta({ id: 'Brand' })

const tag = 'Brands'

export const brandDocs: RouteDocs = {
  'GET /api/brands': {
    tag,
    summary: 'List brands',
    description: '`q` searches the name and the website.',
    query: listQuery,
    status: 200,
    response: listOf(brand),
  },
  'GET /api/brands/:id': {
    tag,
    summary: 'Get a brand',
    status: 200,
    response: z.strictObject({ brand }),
  },
  'POST /api/brands': {
    tag,
    summary: 'Add a brand',
    description:
      'A name is unique, whatever its case. The website is an `http` or `https` link.',
    body: createBody,
    example: {
      name: 'Northlane',
      url: 'https://northlane.example.com',
      description: 'Running gear for cold days',
    },
    status: 201,
    response: z.strictObject({ brand }),
    errors: ['name_taken'],
  },
  'PATCH /api/brands/:id': {
    tag,
    summary: 'Edit a brand',
    description: 'Only the sent fields change.',
    body: updateBody,
    exampleId: 1,
    example: { description: 'Running gear for cold days' },
    status: 200,
    response: z.strictObject({ brand }),
    errors: ['name_taken'],
  },
  'DELETE /api/brands/:id': {
    tag,
    summary: 'Delete a brand',
    description: 'Only one without products.',
    status: 204,
    errors: ['has_products'],
  },
}
