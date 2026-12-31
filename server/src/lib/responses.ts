import type { Context } from 'hono'

// The refusals that several routes send. One that only a single resource has
// stays with its routes. The codes are listed in CLAUDE.md, and the client
// translates them.

export const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)

// 400 for a rule that zod cannot check, such as a brand that does not exist
export const invalidFields = (c: Context, fields: Array<string>) =>
  c.json({ error: 'invalid_request', fields }, 400)

export const emailTaken = (c: Context) => c.json({ error: 'email_taken' }, 409)
export const nameTaken = (c: Context) => c.json({ error: 'name_taken' }, 409)
export const codeTaken = (c: Context) => c.json({ error: 'code_taken' }, 409)

// What cannot be deleted while products or orders point to it
export const hasProducts = (c: Context, total: number) =>
  c.json({ error: 'has_products', count: total }, 409)
export const hasOrders = (c: Context, total: number) =>
  c.json({ error: 'has_orders', count: total }, 409)
