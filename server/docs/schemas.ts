import * as z from 'zod'

// What several answers have. They are strict: a field that the API sends and
// the documentation does not name fails the tests.

export const id = z.number().int().positive()
export const moment = z.iso.datetime()
export const cents = z.number().int()

export const listOf = (item: z.ZodType) =>
  z.strictObject({
    data: z.array(item).describe('One page'),
    total: z.number().int().describe('How many match, over all the pages'),
  })
