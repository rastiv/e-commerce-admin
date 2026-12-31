import * as z from 'zod'
import { and, count, eq, isNull } from 'drizzle-orm'
import { categories } from '../db/schema'
import { langQuery } from '../lib/fields'
import { contains, pageOf, pageQuery, sortQuery } from '../lib/list'
import { toSearch } from '../lib/search'
import { defaultLanguage } from '../lib/translations'
import {
  asked,
  fallback,
  namesIn,
  search,
  selectCategories,
  toApiCategory,
} from './read'
import type { Db } from '../db'

const sortColumns = {
  id: categories.id,
  // The order of each level, which the tree shows
  position: categories.position,
  // The name in lower case, so "бягане" and "Обувки" sort as a person
  // expects
  name: search,
  createdAt: categories.createdAt,
  updatedAt: categories.updatedAt,
}

export const listQuery = z.object({
  ...pageQuery,
  // The names are shown, searched and sorted in it
  ...langQuery.shape,
  sort: sortQuery(sortColumns),
  parentId: z
    .union([z.literal('none'), z.coerce.number().int().positive()])
    .optional()
    .describe(
      '`none` for the main categories, or the id of one for its subcategories',
    ),
})

// A page of the categories, and how many match
export const listCategories = async (
  db: Db,
  query: z.output<typeof listQuery>,
) => {
  const { sort, q, lang, parentId } = query
  const where = and(
    parentId === 'none'
      ? isNull(categories.parentId)
      : parentId !== undefined
        ? eq(categories.parentId, parentId)
        : undefined,
    // The search column holds the name in lower case
    q ? contains(search, toSearch(q)) : undefined,
  )

  const { limit, offset, direction } = pageOf(query)
  const joins = namesIn(lang ?? defaultLanguage)
  // One round trip for the page and the total
  const [rows, [totalRow]] = await db.batch([
    selectCategories(db, lang)
      .where(where)
      // The id last, so rows with equal values keep a stable order across
      // pages
      .orderBy(direction(sortColumns[sort]), direction(categories.id))
      .limit(limit)
      .offset(offset),
    // The names, for a search
    db
      .select({ total: count() })
      .from(categories)
      .leftJoin(asked, joins.asked)
      .leftJoin(fallback, joins.fallback)
      .where(where),
  ])

  return { data: rows.map(toApiCategory), total: totalRow.total }
}
