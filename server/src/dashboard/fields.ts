import * as z from 'zod'
import { langQuery } from '../lib/fields'

// More than the days of any period the client offers
const MAX_BOUNDS = 40

// In the format of the columns, so that text compares in time order
const moment = z.iso
  .datetime()
  .transform((value) => new Date(value).toISOString())

export const salesQuery = z.object({
  // The client works them out, as it knows where a day starts for the user,
  // also when the clocks change
  bounds: z
    .string()
    .transform((text) => text.split(','))
    .pipe(z.array(moment).min(2).max(MAX_BOUNDS))
    .refine((bounds) =>
      bounds.every((bound, index) => index === 0 || bounds[index - 1] < bound),
    )
    .meta({
      description:
        'The moments between the columns of the chart, with commas, up to 40. The first one starts the period, and the last one ends it and is not included.',
      example:
        '2026-11-01T00:00:00.000Z,2026-12-01T00:00:00.000Z,2027-01-01T00:00:00.000Z',
    }),
  lang: langQuery.shape.lang,
})
