import { describe, expect, it } from 'vitest'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'shopdesk-shared/roles'
import { ROUTE_ACCESS } from '../docs/openapi'
import { app } from '../src/app'
import { send, signInAs } from './helpers'
import type { Permission } from 'shopdesk-shared/roles'

// Every route of the API, with what it needs. The server enforces
// permissions, so this list is the contract: a route that is not here
// fails the first test below, and so does an entry for a route that is
// gone. The route files test what each route does; this file tests only
// who gets in.
type Access = Permission | 'signed_in' | 'public'

const ROUTES: Array<[method: string, path: string, access: Access]> = [
  ['GET', '/api/health', 'public'],
  ['POST', '/api/auth/demo', 'public'],
  ['POST', '/api/auth/logout', 'public'],
  ['GET', '/api/auth/me', 'signed_in'],

  ['PATCH', '/api/profile', 'signed_in'],
  ['PUT', '/api/profile/password', 'signed_in'],

  ['GET', '/api/settings', 'view_settings'],
  ['GET', '/api/settings/currency', 'signed_in'],
  ['PATCH', '/api/settings', 'edit_settings'],

  ['GET', '/api/shipping-methods', 'view_settings'],
  ['POST', '/api/shipping-methods', 'edit_settings'],
  ['PUT', '/api/shipping-methods/order', 'edit_settings'],
  ['PATCH', '/api/shipping-methods/:id', 'edit_settings'],
  ['DELETE', '/api/shipping-methods/:id', 'edit_settings'],

  ['GET', '/api/users', 'view_users'],
  ['GET', '/api/users/:id', 'view_users'],
  ['POST', '/api/users', 'add_user'],
  ['PATCH', '/api/users/:id', 'edit_user'],
  ['PUT', '/api/users/:id/password', 'edit_user'],
  ['DELETE', '/api/users/:id', 'delete_user'],

  ['GET', '/api/customers', 'view_customers'],
  ['GET', '/api/customers/:id', 'view_customers'],
  ['POST', '/api/customers', 'add_customer'],
  ['PATCH', '/api/customers/:id', 'edit_customer'],
  ['DELETE', '/api/customers/:id', 'delete_customer'],

  ['GET', '/api/brands', 'view_brands'],
  ['GET', '/api/brands/:id', 'view_brands'],
  ['POST', '/api/brands', 'add_brand'],
  ['PATCH', '/api/brands/:id', 'edit_brand'],
  ['DELETE', '/api/brands/:id', 'delete_brand'],

  ['GET', '/api/categories', 'view_categories'],
  ['GET', '/api/categories/:id', 'view_categories'],
  ['POST', '/api/categories', 'add_category'],
  ['PATCH', '/api/categories/:id', 'edit_category'],
  ['POST', '/api/categories/:id/move', 'edit_category'],
  ['DELETE', '/api/categories/:id', 'delete_category'],

  ['GET', '/api/products', 'view_products'],
  ['GET', '/api/products/:id', 'view_products'],
  ['POST', '/api/products', 'add_product'],
  ['POST', '/api/products/images', 'edit_product'],
  // As in a shop, whose images anyone can see
  ['GET', '/api/images/:file', 'public'],
  ['PATCH', '/api/products/:id', 'edit_product'],
  ['DELETE', '/api/products/:id', 'delete_product'],

  ['GET', '/api/dashboard/sales', 'view_dashboard'],
  ['GET', '/api/dashboard/tasks', 'view_dashboard'],

  ['GET', '/api/discounts', 'view_discounts'],
  ['GET', '/api/discounts/:id', 'view_discounts'],
  ['POST', '/api/discounts', 'add_discount'],
  ['PATCH', '/api/discounts/:id', 'edit_discount'],
  ['DELETE', '/api/discounts/:id', 'delete_discount'],

  ['GET', '/api/orders', 'view_orders'],
  ['GET', '/api/orders/filters', 'view_orders'],
  ['GET', '/api/orders/:id', 'view_orders'],
  ['POST', '/api/orders', 'add_order'],
  ['PATCH', '/api/orders/:id', 'edit_order'],
  ['POST', '/api/orders/:id/status', 'edit_order'],
  ['POST', '/api/orders/:id/returns', 'edit_order'],
  ['POST', '/api/orders/:id/payment', 'settle_payments'],
  ['DELETE', '/api/orders/:id', 'delete_order'],

  ['GET', '/api/payments', 'view_payments'],
  ['GET', '/api/payments/export', 'view_payments'],

  ['GET', '/api/languages', 'view_languages'],
  ['GET', '/api/languages/:code', 'view_languages'],
  ['POST', '/api/languages', 'add_language'],
  ['PUT', '/api/languages/order', 'edit_language'],
  ['PATCH', '/api/languages/:code', 'edit_language'],
  ['DELETE', '/api/languages/:code', 'delete_language'],
]

const PROTECTED = ROUTES.filter(
  (route): route is [string, string, Exclude<Access, 'public'>] =>
    route[2] !== 'public',
)

// An id or a language code that does not exist, so a request that gets in
// changes nothing.
// The body is empty, so it fails validation after the permission check.
const requestTo = (method: string, path: string, cookie?: string) =>
  send(method, path.replace(':id', '999999').replace(':code', 'mt'), {
    cookie,
    body: method === 'GET' ? undefined : {},
  })

const errorOf = async (response: Response) => {
  const body: unknown = await response.json().catch(() => null)
  return typeof body === 'object' && body !== null && 'error' in body
    ? body.error
    : undefined
}

describe('the route list', () => {
  it('names every route of the API, and only those', () => {
    // Middleware such as csrf() is registered with the method ALL
    const actual = new Set(
      app.routes
        .filter((route) => route.method !== 'ALL')
        .map((route) => `${route.method} ${route.path}`),
    )
    const listed = new Set(ROUTES.map(([method, path]) => `${method} ${path}`))

    expect([...actual].filter((route) => !listed.has(route))).toEqual([])
    expect([...listed].filter((route) => !actual.has(route))).toEqual([])
  })

  it('says the same as the guards, which the documentation reads', () => {
    expect(Object.fromEntries(ROUTE_ACCESS)).toEqual(
      Object.fromEntries(
        ROUTES.map(([method, path, access]) => [`${method} ${path}`, access]),
      ),
    )
  })
})

// One test for each role and not for each route: the database is made anew
// before every test, which takes longer than all the requests of one role.
// expect.soft goes on after a failure, so every wrong route is named.
describe('who gets in', () => {
  it('answers 401 without a session', async () => {
    for (const [method, path] of PROTECTED) {
      const response = await requestTo(method, path)
      expect
        .soft([response.status, await errorOf(response)], `${method} ${path}`)
        .toEqual([401, 'unauthorized'])
    }
  })

  it.each(ROLE_IDS)('lets %s in exactly where the role may', async (role) => {
    const { cookie } = await signInAs(role)
    for (const [method, path, access] of PROTECTED) {
      const route = `${method} ${path} (${access})`
      const response = await requestTo(method, path, cookie)
      const error = await errorOf(response)

      if (access === 'signed_in' || ROLE_PERMISSIONS[role].includes(access)) {
        expect.soft(response.status, route).not.toBe(401)
        expect.soft(error, route).not.toBe('forbidden')
      } else {
        expect.soft([response.status, error], route).toEqual([403, 'forbidden'])
      }
    }
  })
})
