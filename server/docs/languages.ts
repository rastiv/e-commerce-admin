import * as z from 'zod'
import { LANGUAGE_CODES } from 'shopdesk-shared/languages'
import {
  createLanguageBody,
  languageOrderBody,
  updateLanguageBody,
} from '../src/languages/fields'
import { listQuery } from '../src/routes/languages'
import { listOf, moment } from './schemas'
import type { RouteDocs } from './route'

const language = z
  .strictObject({
    code: z.enum(LANGUAGE_CODES).describe('ISO 639-1'),
    name: z.string().describe('In the language itself, such as Български'),
    isDefault: z
      .boolean()
      .describe('Shown where another language has no translation'),
    isActive: z.boolean().describe('Whether the forms offer it'),
    position: z.number().int(),
    translationCount: z
      .number()
      .int()
      .describe('Of categories, products and shipping methods'),
    createdAt: moment,
    updatedAt: moment,
  })
  .meta({ id: 'Language' })

const tag = 'Languages'

export const languageDocs: RouteDocs = {
  'GET /api/languages': {
    tag,
    summary: 'List languages',
    description:
      'The languages that the catalog is translated into, not those of the interface.',
    query: listQuery,
    status: 200,
    response: listOf(language),
  },
  'GET /api/languages/:code': {
    tag,
    summary: 'Get a language',
    status: 200,
    response: z.strictObject({ language }),
  },
  'POST /api/languages': {
    tag,
    summary: 'Add a language',
    description: 'It is never the default. The code cannot change later.',
    body: createLanguageBody,
    example: { code: 'de', name: 'Deutsch' },
    status: 201,
    response: z.strictObject({ language }),
    errors: ['code_taken'],
  },
  'PUT /api/languages/order': {
    tag,
    summary: 'Set the order of the languages',
    description:
      'Takes the code of every language, each once, and answers with all of them in the new order.',
    body: languageOrderBody,
    example: { codes: ['bg', 'en'] },
    status: 200,
    response: listOf(language),
  },
  'PATCH /api/languages/:code': {
    tag,
    summary: 'Edit a language',
    description:
      'Only the sent fields change. The default changes only by making another language the default, which must be active and have every category, product and shipping method translated.',
    body: updateLanguageBody,
    exampleId: 'bg',
    example: { isActive: false },
    status: 200,
    response: z.strictObject({ language }),
    errors: ['default_language', 'missing_translations'],
  },
  'DELETE /api/languages/:code': {
    tag,
    summary: 'Delete a language',
    description:
      'Only one without translations, and never the default. Deactivate it instead.',
    status: 204,
    errors: ['default_language', 'has_translations'],
  },
}
