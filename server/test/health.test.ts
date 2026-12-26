import { describe, expect, it } from 'vitest'
// Renamed: ESLint takes a bare `exports` for CommonJS
import { exports as worker } from 'cloudflare:workers'

// Requests go through the Worker's own fetch handler, as in production
const request = (path: string) =>
  worker.default.fetch(new Request(`http://localhost${path}`))

describe('API', () => {
  it('reports that it runs and the database has its migrations', async () => {
    const response = await request('/api/health')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok' })
  })

  it('answers an unknown API path with a JSON 404', async () => {
    const response = await request('/api/nothing-here')
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'not_found' })
  })
})
