import { describe, expect, it } from 'vitest'
import committed from '../../client/public/openapi.json'
import { DOCS, ROUTE_ACCESS, buildOpenApi } from '../docs/openapi'
import { documentedProblem } from './documented'

// The routes that /docs does not describe yet. This list only gets shorter: a
// new route is described when it is added.
const NOT_YET = [
  'GET /api/health',
  'POST /api/auth/demo',
  'POST /api/auth/logout',
  'GET /api/auth/me',
  'PATCH /api/profile',
  'PUT /api/profile/password',
  'GET /api/settings',
  'GET /api/settings/currency',
  'PATCH /api/settings',
  'GET /api/shipping-methods',
  'POST /api/shipping-methods',
  'PUT /api/shipping-methods/order',
  'PATCH /api/shipping-methods/:id',
  'DELETE /api/shipping-methods/:id',
  'GET /api/users',
  'GET /api/users/:id',
  'POST /api/users',
  'PATCH /api/users/:id',
  'PUT /api/users/:id/password',
  'DELETE /api/users/:id',
  'GET /api/customers',
  'GET /api/customers/:id',
  'POST /api/customers',
  'PATCH /api/customers/:id',
  'DELETE /api/customers/:id',
  'GET /api/categories',
  'GET /api/categories/:id',
  'POST /api/categories',
  'PATCH /api/categories/:id',
  'POST /api/categories/:id/move',
  'DELETE /api/categories/:id',
  'GET /api/products',
  'GET /api/products/:id',
  'POST /api/products',
  'POST /api/products/images',
  'GET /api/images/:file',
  'PATCH /api/products/:id',
  'DELETE /api/products/:id',
  'GET /api/dashboard/sales',
  'GET /api/dashboard/tasks',
  'GET /api/discounts',
  'GET /api/discounts/:id',
  'POST /api/discounts',
  'PATCH /api/discounts/:id',
  'DELETE /api/discounts/:id',
  'GET /api/payments',
  'GET /api/payments/export',
  'GET /api/languages',
  'GET /api/languages/:code',
  'POST /api/languages',
  'PUT /api/languages/order',
  'PATCH /api/languages/:code',
  'DELETE /api/languages/:code',
]

describe('the documentation of the API', () => {
  it('describes every route, except the ones still listed here', () => {
    const missing = [...ROUTE_ACCESS.keys()].filter((route) => !(route in DOCS))
    expect(missing.sort()).toEqual([...NOT_YET].sort())
  })

  it('is written to the file that /docs shows', () => {
    // If this fails, run `pnpm run docs` in server/
    expect(committed).toEqual(JSON.parse(JSON.stringify(buildOpenApi())))
  })
})

// Every other test relies on this check, through request() in helpers.ts
describe('the check of the answers', () => {
  const brand = {
    id: 1,
    name: 'Acme',
    url: null,
    description: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
  const check = (status: number, body: unknown, path = '/api/brands/1') =>
    documentedProblem('GET', path, status, body)

  it('takes an answer as it is described', () => {
    expect(check(200, { brand })).toBeNull()
    expect(check(404, { error: 'not_found' })).toBeNull()
  })

  it('finds a field too many, a field too few and another type', () => {
    expect(check(200, { brand: { ...brand, secret: 1 } })).toContain('secret')
    expect(check(200, { brand: { ...brand, name: undefined } })).toContain(
      'name',
    )
    expect(check(200, { brand: { ...brand, id: '1' } })).toContain('id')
  })

  it('finds a status or a code that is not described', () => {
    expect(check(201, { brand })).toContain('201')
    expect(check(409, { error: 'has_products', count: 1 })).toContain(
      'has_products',
    )
  })

  it('tells a fixed path from an id, and leaves out other routes', () => {
    expect(
      check(
        200,
        { shippingMethods: [], discounts: [], maxTotal: 0 },
        '/api/orders/filters?lang=en',
      ),
    ).toBeNull()
    expect(check(200, { anything: true }, '/api/nowhere')).toBeNull()
  })
})
