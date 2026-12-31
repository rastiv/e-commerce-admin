import { Hono } from 'hono'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { requirePermission } from '../auth/middleware'
import { invalidFields, notFound } from '../lib/responses'
import { readId, readJson, readQuery } from '../lib/validation'
import { deleteOrder, setStatus, settlePayment } from '../orders/actions'
import { createOrder } from '../orders/create'
import { editOrder } from '../orders/edit'
import {
  createOrderBody,
  langQuery,
  paymentBody,
  returnBody,
  statusBody,
  updateOrderBody,
} from '../orders/fields'
import { listFilters, listOrders, listQuery } from '../orders/list'
import { orderDetails } from '../orders/read'
import { returnItems } from '../orders/returns'
import type { Context } from 'hono'
import type { OrderRefusal } from '../orders/refusals'
import type { AppEnv } from '../types'

// Only the requests and the responses. What happens to an order is in
// src/orders.

const refuse = (c: Context, refusal: OrderRefusal) => {
  if (refusal.error === 'not_found') return notFound(c)
  if (refusal.error === 'invalid_request') {
    return invalidFields(c, refusal.fields)
  }
  return c.json(refusal, 409)
}

export const ordersRoutes = new Hono<AppEnv>()

ordersRoutes.get('/', requirePermission(PERMISSIONS.VIEW_ORDERS), async (c) => {
  const query = readQuery(c, listQuery)
  if (query.response) return query.response
  return c.json(await listOrders(getDb(c.env.DB), query.data))
})

// Before /:id, which would take it for a number
ordersRoutes.get(
  '/filters',
  requirePermission(PERMISSIONS.VIEW_ORDERS),
  async (c) => {
    const query = readQuery(c, langQuery)
    if (query.response) return query.response
    return c.json(await listFilters(getDb(c.env.DB), query.data.lang))
  },
)

ordersRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_ORDERS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const query = readQuery(c, langQuery)
    if (query.response) return query.response
    const order = await orderDetails(getDb(c.env.DB), id, query.data.lang)
    return order ? c.json({ order }) : notFound(c)
  },
)

ordersRoutes.post('/', requirePermission(PERMISSIONS.ADD_ORDER), async (c) => {
  const body = await readJson(c, createOrderBody)
  if (body.response) return body.response
  const db = getDb(c.env.DB)
  const created = await createOrder(db, c.get('user'), body.data)
  if (created.refusal) return refuse(c, created.refusal)
  return c.json({ order: await orderDetails(db, created.id) }, 201)
})

// Of an order that is still new, everything. Later, only the note.
ordersRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_ORDER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateOrderBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const refusal = await editOrder(db, c.get('user'), id, body.data)
    if (refusal) return refuse(c, refusal)
    return c.json({ order: await orderDetails(db, id) })
  },
)

ordersRoutes.post(
  '/:id/status',
  requirePermission(PERMISSIONS.EDIT_ORDER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, statusBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const refusal = await setStatus(db, c.get('user'), id, body.data)
    if (refusal) return refuse(c, refusal)
    return c.json({ order: await orderDetails(db, id) })
  },
)

ordersRoutes.post(
  '/:id/returns',
  requirePermission(PERMISSIONS.EDIT_ORDER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, returnBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const refusal = await returnItems(db, c.get('user'), id, body.data)
    if (refusal) return refuse(c, refusal)
    return c.json({ order: await orderDetails(db, id) })
  },
)

ordersRoutes.post(
  '/:id/payment',
  requirePermission(PERMISSIONS.SETTLE_PAYMENTS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, paymentBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const refusal = await settlePayment(db, c.get('user'), id, body.data)
    if (refusal) return refuse(c, refusal)
    return c.json({ order: await orderDetails(db, id) })
  },
)

ordersRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_ORDER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const refusal = await deleteOrder(getDb(c.env.DB), id)
    return refusal ? refuse(c, refusal) : c.body(null, 204)
  },
)
