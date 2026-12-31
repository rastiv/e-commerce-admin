import { Hono } from 'hono'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { requirePermission } from '../auth/middleware'
import { notFound, refuse } from '../lib/responses'
import { readId, readJson, readQuery } from '../lib/validation'
import { createCustomerBody, updateCustomerBody } from '../customers/fields'
import { listCustomers, listQuery } from '../customers/list'
import { customerDetails } from '../customers/read'
import { createCustomer, deleteCustomer, editCustomer } from '../customers/save'
import type { AppEnv } from '../types'

// Only the requests and the responses. What happens to a customer is in
// src/customers.

export const customersRoutes = new Hono<AppEnv>()

customersRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_CUSTOMERS),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    return c.json(await listCustomers(getDb(c.env.DB), query.data))
  },
)

customersRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_CUSTOMERS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const customer = await customerDetails(getDb(c.env.DB), id)
    return customer ? c.json({ customer }) : notFound(c)
  },
)

customersRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_CUSTOMER),
  async (c) => {
    const body = await readJson(c, createCustomerBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const created = await createCustomer(db, body.data)
    if (created.refusal) return refuse(c, created.refusal)
    return c.json({ customer: await customerDetails(db, created.id) }, 201)
  },
)

customersRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_CUSTOMER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateCustomerBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const refusal = await editCustomer(db, id, body.data)
    if (refusal) return refuse(c, refusal)
    return c.json({ customer: await customerDetails(db, id) })
  },
)

customersRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_CUSTOMER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const refusal = await deleteCustomer(getDb(c.env.DB), id)
    return refusal ? refuse(c, refusal) : c.body(null, 204)
  },
)
