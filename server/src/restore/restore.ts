import { UPLOAD_PREFIX } from '../lib/images'
import { RESTORED_TABLES, restoreStatements } from './statements'

export type RestoreResult =
  | { restored: true; rowsWritten: number; durationMs: number }
  | { restored: false; emptyCopies: Array<string> }

// Puts the demo data back: deletes the visitors' changes and copies the
// seed_ tables into the real ones. All of it runs in one D1 batch, which is
// a transaction, so a failure leaves the data as it was. The work happens
// in D1, which keeps the Worker well within its 10 ms of CPU.
export const restoreDemoData = async (
  db: D1Database,
): Promise<RestoreResult> => {
  // An empty copy means the seed was never loaded into this database.
  // Restoring would then delete everything and put nothing back.
  const counts = await db.batch<{ n: number }>(
    RESTORED_TABLES.map((table) =>
      db.prepare(`SELECT COUNT(*) AS n FROM seed_${table}`),
    ),
  )
  const emptyCopies = RESTORED_TABLES.filter(
    (_table, index) => (counts[index].results[0]?.n ?? 0) === 0,
  ).map((table) => `seed_${table}`)
  if (emptyCopies.length > 0) return { restored: false, emptyCopies }

  const started = Date.now()
  const results = await db.batch(
    restoreStatements().map((statement) => db.prepare(statement)),
  )
  return {
    restored: true,
    // What counts against D1's daily limit of 100,000 written rows. Index
    // updates count too.
    rowsWritten: results.reduce(
      (sum, result) => sum + result.meta.rows_written,
      0,
    ),
    durationMs: Date.now() - started,
  }
}

// Deletes the images that visitors uploaded. After the database, so no
// product points to a file that is gone.
export const deleteUploads = async (bucket: R2Bucket): Promise<number> => {
  let deleted = 0
  for (;;) {
    // Up to 1,000 files, which is also the most that one delete takes
    const { objects, truncated } = await bucket.list({ prefix: UPLOAD_PREFIX })
    if (objects.length > 0) await bucket.delete(objects.map(({ key }) => key))
    deleted += objects.length
    if (!truncated) return deleted
  }
}

// The cron trigger in wrangler.jsonc calls this every night
export const scheduled: ExportedHandlerScheduledHandler<Env> = async (
  _controller,
  env,
) => {
  const result = await restoreDemoData(env.DB)
  // Shows in the Worker's logs, locally in the terminal of `wrangler dev`
  if (result.restored) {
    const filesDeleted = await deleteUploads(env.UPLOADS)
    console.log(JSON.stringify({ event: 'restore', ...result, filesDeleted }))
  } else {
    console.error(
      JSON.stringify({
        event: 'restore_skipped',
        reason: 'empty_copies',
        ...result,
      }),
    )
  }
}
