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

// The cron trigger in wrangler.jsonc calls this every night
export const scheduled: ExportedHandlerScheduledHandler<Env> = async (
  _controller,
  env,
) => {
  const result = await restoreDemoData(env.DB)
  // Shows in the Worker's logs, locally in the terminal of `wrangler dev`
  if (result.restored) {
    console.log(JSON.stringify({ event: 'restore', ...result }))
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
