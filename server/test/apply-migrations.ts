import { beforeEach } from 'vitest'
import { applyD1Migrations, reset } from 'cloudflare:test'
import { env } from 'cloudflare:workers'

// Each test starts from an empty database with the current schema, so
// tests do not see each other's writes. reset() deletes everything,
// including the tables, so the migrations run again after it.
beforeEach(async () => {
  await reset()
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)
})
