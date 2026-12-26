import { drizzle } from 'drizzle-orm/d1'
import * as schema from './schema'

// Cheap to create: it only wraps the binding. Create one per request.
export function getDb(database: D1Database) {
  return drizzle(database, { schema })
}

export type Db = ReturnType<typeof getDb>
