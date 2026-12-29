import path from 'node:path'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

// The tests run inside workerd, the Workers runtime, with a local D1
// database. test/apply-migrations.ts empties it before each test.
export default defineConfig(async () => {
  // Read in Node, then applied inside the runtime by test/apply-migrations.ts
  const migrations = await readD1Migrations(
    path.join(import.meta.dirname, 'migrations'),
  )

  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: './wrangler.jsonc' },
        miniflare: { bindings: { TEST_MIGRATIONS: migrations } },
      }),
    ],
    test: {
      // sanitize-html is CommonJS and requires an ES module, which the test
      // runner cannot load file by file. Bundled first, as Wrangler does for
      // the Worker, it loads.
      deps: {
        optimizer: { ssr: { enabled: true, include: ['sanitize-html'] } },
      },
      setupFiles: ['./test/apply-migrations.ts'],
    },
  }
})
