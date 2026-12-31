// Writes the OpenAPI description of the API to client/public/openapi.json,
// which the page /docs shows. The file is committed: run `pnpm run docs` after
// a change to a documented route. A test fails while the two differ.
//
// It is a static file, so showing it does not reach the Worker.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { runnerImport } from 'vite'

const root = path.join(import.meta.dirname, '..')
// Through Vite, as Node cannot load the Worker's code, whose imports leave
// out the .ts
const { module } = await runnerImport<{ buildOpenApi: () => object }>(
  path.join(root, 'docs', 'openapi.ts'),
  { root, configFile: false, logLevel: 'error' },
)

writeFileSync(
  path.join(root, '..', 'client', 'public', 'openapi.json'),
  `${JSON.stringify(module.buildOpenApi(), null, 2)}\n`,
)
console.log('Wrote client/public/openapi.json')
