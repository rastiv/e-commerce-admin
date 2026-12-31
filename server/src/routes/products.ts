import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { MAX_IMAGE_BYTES } from 'shopdesk-shared/images'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { requirePermission } from '../auth/middleware'
import { langQuery } from '../lib/fields'
import { imageTypeOf } from '../lib/images'
import { notFound, refuse } from '../lib/responses'
import { readId, readJson, readQuery } from '../lib/validation'
import { createProductBody, updateProductBody } from '../products/fields'
import { listProducts, listQuery } from '../products/list'
import { productDetails } from '../products/read'
import { createProduct, deleteProduct, editProduct } from '../products/save'
import { storeImage } from '../products/upload'
import type { AppEnv } from '../types'

// Only the requests and the responses. What happens to a product is in
// src/products.

export const productsRoutes = new Hono<AppEnv>()

productsRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_PRODUCTS),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    return c.json(await listProducts(getDb(c.env.DB), query.data))
  },
)

// Takes the bytes of one image as the body. Every role that adds products also
// edits them, so one permission covers both forms.
productsRoutes.post(
  '/images',
  requirePermission(PERMISSIONS.EDIT_PRODUCT),
  bodyLimit({
    maxSize: MAX_IMAGE_BYTES,
    onError: (c) => c.json({ error: 'payload_too_large' }, 413),
  }),
  async (c) => {
    const bytes = await c.req.arrayBuffer()
    // By its first bytes, not by what the request says it is
    const type = imageTypeOf(new Uint8Array(bytes))
    if (!type) return c.json({ error: 'unsupported_image' }, 415)

    const image = await storeImage(c.env, bytes, type)
    return image
      ? c.json({ image }, 201)
      : c.json({ error: 'upload_limit' }, 429)
  },
)

productsRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_PRODUCTS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const query = readQuery(c, langQuery)
    if (query.response) return query.response
    const product = await productDetails(getDb(c.env.DB), id, query.data.lang)
    return product ? c.json({ product }) : notFound(c)
  },
)

productsRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_PRODUCT),
  async (c) => {
    const body = await readJson(c, createProductBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const created = await createProduct(db, body.data)
    if (created.refusal) return refuse(c, created.refusal)
    return c.json({ product: await productDetails(db, created.id) }, 201)
  },
)

productsRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_PRODUCT),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateProductBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const refusal = await editProduct(db, id, body.data)
    if (refusal) return refuse(c, refusal)
    return c.json({ product: await productDetails(db, id) })
  },
)

productsRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_PRODUCT),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const refusal = await deleteProduct(getDb(c.env.DB), id)
    return refusal ? refuse(c, refusal) : c.body(null, 204)
  },
)
