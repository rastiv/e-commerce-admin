import type { D1Migration } from 'cloudflare:test'

// Bindings that exist only in the tests (see vitest.config.ts)
declare global {
  namespace Cloudflare {
    interface Env {
      TEST_MIGRATIONS: Array<D1Migration>
    }
  }

  // Vite lists the files of a folder when it loads a test
  interface ImportMeta {
    glob: (
      pattern: string,
      options?: { query?: string },
    ) => Record<string, () => Promise<unknown>>
  }
}
