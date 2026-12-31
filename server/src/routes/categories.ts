import { Hono } from 'hono'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { requirePermission } from '../auth/middleware'
import {
  categoryMoveBody,
  createCategoryBody,
  updateCategoryBody,
} from '../categories/fields'
import { listCategories, listQuery } from '../categories/list'
import { moveCategory } from '../categories/move'
import { categoryWithTranslations } from '../categories/read'
import {
  createCategory,
  deleteCategory,
  editCategory,
} from '../categories/save'
import { langQuery } from '../lib/fields'
import { notFound, refuse } from '../lib/responses'
import { readId, readJson, readQuery } from '../lib/validation'
import type { AppEnv } from '../types'

// Only the requests and the responses. What happens to a category is in
// src/categories.

export const categoriesRoutes = new Hono<AppEnv>()

categoriesRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_CATEGORIES),
  async (c) => {
    const query = readQuery(c, listQuery)
    if (query.response) return query.response
    return c.json(await listCategories(getDb(c.env.DB), query.data))
  },
)

// One category, with its names in the language asked for, as in a list,
// and all its translations, for the edit form
categoriesRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_CATEGORIES),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const query = readQuery(c, langQuery)
    if (query.response) return query.response
    const category = await categoryWithTranslations(
      getDb(c.env.DB),
      id,
      query.data.lang,
    )
    return category ? c.json({ category }) : notFound(c)
  },
)

categoriesRoutes.post(
  '/',
  requirePermission(PERMISSIONS.ADD_CATEGORY),
  async (c) => {
    const body = await readJson(c, createCategoryBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const created = await createCategory(db, body.data)
    if (created.refusal) return refuse(c, created.refusal)
    return c.json(
      { category: await categoryWithTranslations(db, created.id) },
      201,
    )
  },
)

categoriesRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_CATEGORY),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateCategoryBody)
    if (body.response) return body.response
    const db = getDb(c.env.DB)
    const refusal = await editCategory(db, id, body.data)
    if (refusal) return refuse(c, refusal)
    return c.json({ category: await categoryWithTranslations(db, id) })
  },
)

categoriesRoutes.post(
  '/:id/move',
  requirePermission(PERMISSIONS.EDIT_CATEGORY),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, categoryMoveBody)
    if (body.response) return body.response
    const refusal = await moveCategory(getDb(c.env.DB), id, body.data)
    return refusal ? refuse(c, refusal) : c.body(null, 204)
  },
)

categoriesRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_CATEGORY),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const refusal = await deleteCategory(getDb(c.env.DB), id)
    return refusal ? refuse(c, refusal) : c.body(null, 204)
  },
)
