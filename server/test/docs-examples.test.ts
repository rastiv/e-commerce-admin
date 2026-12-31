import { env } from 'cloudflare:workers'
import { expect, it } from 'vitest'
import { DOCS, ROUTE_ACCESS } from '../docs/openapi'
import { restoreDemoData } from '../src/restore/restore'
import { loadSeedCopies } from './demo-data'
import { login, send } from './helpers'

// /docs fills the requests in with these, so each must work as it is

// A role signs in as a demo account, which keeps its password
const REFUSED: Record<string, number> = { 'PUT /api/profile/password': 403 }

const withBody = Object.entries(DOCS).filter(([, doc]) => doc.body)

it.each(withBody)('%s has an example that says what it means', (_, doc) => {
  // Also finds a misspelled key, which the schema would drop
  expect(doc.body?.parse(doc.example)).toMatchObject(doc.example as object)
})

it('the API takes every example with the demo data', async () => {
  await loadSeedCopies()
  for (const [route, doc] of withBody) {
    // One example may be in the way of another
    await restoreDemoData(env.DB)
    const isPublic = ROUTE_ACCESS.get(route) === 'public'
    const [method, path] = route.split(' ')
    const response = await send(
      method,
      path.replace(/:\w+/, String(doc.exampleId)),
      {
        cookie: isPublic ? undefined : await login('admin@example.com'),
        body: doc.example,
      },
    )
    expect([route, response.status, await response.text()]).toEqual([
      route,
      REFUSED[route] ?? doc.status,
      expect.anything(),
    ])
  }
})
