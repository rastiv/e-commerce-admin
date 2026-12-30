import { Hono } from 'hono'
import * as z from 'zod'
import { eq } from 'drizzle-orm'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import { SETTINGS_ID, settings } from '../db/schema'
import { requireAuth, requirePermission } from '../auth/middleware'
import { readJson } from '../lib/validation'
import { settingsFields } from '../settings/fields'
import type { SettingsRow } from '../db/schema'
import type { AppEnv } from '../types'

// The fields the API sends, listed one by one, so a new column is not sent
// by accident
const toApiSettings = (row: SettingsRow) => ({
  shopName: row.shopName,
  email: row.email,
  phone: row.phone,
  address: row.address,
  currency: row.currency,
  vatRate: row.vatRate,
  vatNumber: row.vatNumber,
  cashOnDeliveryActive: row.cashOnDeliveryActive,
  cashOnDeliveryFee: row.cashOnDeliveryFee,
  bankTransferActive: row.bankTransferActive,
  bankHolder: row.bankHolder,
  iban: row.iban,
  cardActive: row.cardActive,
  returnDays: row.returnDays,
  updatedAt: row.updatedAt,
})

const updateBody = z.object(settingsFields).partial()

// The one row, which a migration adds and nothing deletes for good
const readSettings = async (db: ReturnType<typeof getDb>) => {
  const row = await db
    .select()
    .from(settings)
    .where(eq(settings.id, SETTINGS_ID))
    .get()
  if (!row) throw new Error('The settings row is missing')
  return row
}

export const settingsRoutes = new Hono<AppEnv>()

settingsRoutes.get(
  '/',
  requirePermission(PERMISSIONS.VIEW_SETTINGS),
  async (c) => {
    const row = await readSettings(getDb(c.env.DB))
    return c.json({ settings: toApiSettings(row) })
  },
)

// Every role sees prices, so every signed-in user may read the currency,
// but not the other settings
settingsRoutes.get('/currency', requireAuth, async (c) => {
  const { currency } = await readSettings(getDb(c.env.DB))
  return c.json({ currency })
})

// Changing the currency leaves the prices as they are: 49.90 stays 49.90
settingsRoutes.patch(
  '/',
  requirePermission(PERMISSIONS.EDIT_SETTINGS),
  async (c) => {
    const body = await readJson(c, updateBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    // A customer cannot pay by bank transfer without the account
    const next = { ...(await readSettings(db)), ...body.data }
    if (next.bankTransferActive) {
      const missing = (['bankHolder', 'iban'] as const).filter(
        (field) => !next[field],
      )
      if (missing.length) {
        return c.json({ error: 'invalid_request', fields: missing }, 400)
      }
    }

    // .partial() leaves out a missing key, so only sent fields change
    if (Object.keys(body.data).length > 0) {
      await db
        .update(settings)
        .set(body.data)
        .where(eq(settings.id, SETTINGS_ID))
    }
    return c.json({ settings: toApiSettings(await readSettings(db)) })
  },
)
