import * as z from 'zod'
import { asc, desc, sql } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

// What every list route accepts, besides its own sort columns and filters
export const pageQuery = {
  page: z.coerce.number().int().min(1).default(1),
  // Always paginated, to keep D1 reads low
  limit: z.coerce.number().int().min(1).max(100).default(10),
  order: z.enum(['asc', 'desc']).default('asc'),
  // Free text that a route matches against some of its columns
  q: z.string().trim().max(100).optional(),
}

// Where a page starts, and asc() or desc() for its sort columns
export const pageOf = ({
  page,
  limit,
  order,
}: {
  page: number
  limit: number
  order: 'asc' | 'desc'
}) => ({
  limit,
  offset: (page - 1) * limit,
  direction: order === 'desc' ? desc : asc,
})

// A filter that is true or false in the URL
export const queryFlag = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

// The sort parameter: one of the keys of a route's sort columns
export const sortQuery = <TKey extends string>(
  columns: Record<TKey, unknown>,
) =>
  z.enum(Object.keys(columns) as [TKey, ...Array<TKey>]).default('id' as TKey)

// Matches the search text anywhere in the value. LIKE ignores case only for
// ASCII letters. % and _ in the text are matched as themselves.
export const contains = (column: SQL | SQLiteColumn, text: string) =>
  sql`${column} LIKE ${`%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`} ESCAPE '\\'`

// First and last name together, so "Ada Love" finds Ada Lovelace
export const fullName = (first: SQLiteColumn, last: SQLiteColumn) =>
  sql`${first} || ' ' || ${last}`
