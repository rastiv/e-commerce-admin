import * as z from 'zod'

// What several answers have. They are strict: a field that the API sends and
// the documentation does not name fails the tests.

export const id = z.number().int().positive()
export const moment = z.iso.datetime()
export const cents = z.number().int()

export const missingLanguages = z
  .array(z.string())
  .describe('The active languages it has no translation in')

export const translations = z
  .record(
    z.string(),
    z.strictObject({ name: z.string(), description: z.string().nullable() }),
  )
  .describe('All of them, by language code')

export const listOf = (item: z.ZodType) =>
  z.strictObject({
    data: z.array(item).describe('One page'),
    total: z.number().int().describe('How many match, over all the pages'),
  })
