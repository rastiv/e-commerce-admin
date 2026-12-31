import * as z from 'zod'
import { languageCode } from '../categories/fields'

// More than the days of any period the client offers
const MAX_BOUNDS = 40

// In the format of the columns, so that text compares in time order
const moment = z.iso
  .datetime()
  .transform((value) => new Date(value).toISOString())

export const salesQuery = z.object({
  // The moments between the columns of the chart, with commas: the first one
  // starts the period, and the last one ends it and is left out. The client
  // works them out, as it knows where a day starts for the user, also when
  // the clocks change.
  bounds: z
    .string()
    .transform((text) => text.split(','))
    .pipe(z.array(moment).min(2).max(MAX_BOUNDS))
    .refine((bounds) =>
      bounds.every((bound, index) => index === 0 || bounds[index - 1] < bound),
    ),
  lang: languageCode.optional(),
})
