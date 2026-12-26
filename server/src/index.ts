// The Worker. Workers treat each named export of this file as an entry
// point, so it exports only the handlers: the API is in src/app.ts.
import { app } from './app'
import { scheduled } from './restore/restore'

// fetch answers the API requests, and scheduled runs the nightly restore
export default {
  fetch: app.fetch,
  scheduled,
} satisfies ExportedHandler<Env>
