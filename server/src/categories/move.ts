import { and, eq, isNull, or, sql } from 'drizzle-orm'
import { categories } from '../db/schema'
import type * as z from 'zod'
import type { Db } from '../db'
import type { categoryMoveBody } from './fields'
import type { CategoryRefusal } from './refusals'

// Moves a category just before or just after another of its level. Only
// the categories between its old and its new place shift, by one, in the
// same statement, so a long level costs few writes. Gives why it cannot, or
// null once it is done.
export const moveCategory = async (
  db: Db,
  id: number,
  body: z.output<typeof categoryMoveBody>,
): Promise<CategoryRefusal | null> => {
  const isBefore = 'beforeId' in body
  const targetId = 'beforeId' in body ? body.beforeId : body.afterId
  const field = isBefore ? 'beforeId' : 'afterId'

  const place = {
    parentId: categories.parentId,
    position: categories.position,
  }
  const [current, target] = await Promise.all([
    db.select(place).from(categories).where(eq(categories.id, id)).get(),
    db.select(place).from(categories).where(eq(categories.id, targetId)).get(),
  ])
  if (!current) return { error: 'not_found' }
  // The neighbour must be another category of the same level
  if (!target || targetId === id || target.parentId !== current.parentId) {
    return { error: 'invalid_request', fields: [field] }
  }

  const from = current.position
  const to = target.position
  // Up: the categories from the new place to the old one shift down by
  // one. Down: those after the old place up to the new one shift up.
  const movingUp = from > to
  const newPosition = movingUp
    ? isBefore
      ? to
      : to + 1
    : isBefore
      ? to - 1
      : to
  const between = movingUp
    ? and(
        isBefore
          ? sql`${categories.position} >= ${to}`
          : sql`${categories.position} > ${to}`,
        sql`${categories.position} < ${from}`,
      )
    : and(
        sql`${categories.position} > ${from}`,
        isBefore
          ? sql`${categories.position} < ${to}`
          : sql`${categories.position} <= ${to}`,
      )

  if (newPosition !== from) {
    await db
      .update(categories)
      .set({
        position: sql`CASE WHEN ${categories.id} = ${id} THEN ${newPosition} ELSE ${categories.position} ${sql.raw(movingUp ? '+' : '-')} 1 END`,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          current.parentId === null
            ? isNull(categories.parentId)
            : eq(categories.parentId, current.parentId),
          or(eq(categories.id, id), between),
        ),
      )
      .run()
  }
  return null
}
