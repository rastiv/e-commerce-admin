import { eq } from 'drizzle-orm'
import { SETTINGS_ID, settings } from '../db/schema'
import type { Db } from '../db'
import type { SettingsRow } from '../db/schema'

// The one row, which a migration adds and nothing deletes for good
export const readSettings = async (db: Db): Promise<SettingsRow> => {
  const row = await db
    .select()
    .from(settings)
    .where(eq(settings.id, SETTINGS_ID))
    .get()
  if (!row) throw new Error('The settings row is missing')
  return row
}
