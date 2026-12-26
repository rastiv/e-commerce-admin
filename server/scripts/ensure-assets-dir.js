//  @ts-check

// wrangler dev stops when the assets folder in wrangler.jsonc is missing,
// as it is in a fresh clone before the client is built. In development
// Vite serves the app, so an empty folder is enough.
import { mkdirSync } from 'node:fs'

mkdirSync(new URL('../../client/dist', import.meta.url), { recursive: true })
