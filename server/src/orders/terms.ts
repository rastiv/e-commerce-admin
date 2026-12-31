import { and, eq, sql } from 'drizzle-orm'
import {
  languages,
  productTranslations,
  productVariants,
  products,
  shippingMethodTranslations,
  shippingMethods,
} from '../db/schema'
import type { PaymentMethod } from 'shopdesk-shared/orders'
import type { Db } from '../db'
import type { SettingsRow } from '../db/schema'

// What an order copies from the shop when it is made: the products, the
// shipping, and the prices of both. A later change of theirs leaves it as it
// is.

type Names = Record<string, string>

export const isPaymentActive = (method: PaymentMethod, shop: SettingsRow) =>
  ({
    cash_on_delivery: shop.cashOnDeliveryActive,
    bank_transfer: shop.bankTransferActive,
    card: shop.cardActive,
  })[method]

export const feeOf = (method: PaymentMethod, shop: SettingsRow) =>
  method === 'cash_on_delivery' ? shop.cashOnDeliveryFee : 0

// The names as one JSON object. The default language's comes first, which
// is where nameIn() looks when a language is missing.
const namesJson = (
  rows: Array<{ language: string; name: string; isDefault: boolean }>,
): Names =>
  Object.fromEntries(
    [...rows]
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
      .map(({ language, name }) => [language, name]),
  )

export const findShippingMethod = async (db: Db, id: number) => {
  const [[method], names] = await db.batch([
    db
      .select()
      .from(shippingMethods)
      .where(
        and(eq(shippingMethods.id, id), eq(shippingMethods.isActive, true)),
      ),
    db
      .select({
        language: shippingMethodTranslations.language,
        name: shippingMethodTranslations.name,
        isDefault: languages.isDefault,
      })
      .from(shippingMethodTranslations)
      .innerJoin(
        languages,
        eq(languages.code, shippingMethodTranslations.language),
      )
      .where(eq(shippingMethodTranslations.methodId, id)),
  ])
  return (method as typeof method | undefined)
    ? { ...method, names: namesJson(names) }
    : null
}

export const shippingPriceOf = (
  method: { price: number; freeFrom: number | null },
  itemsTotal: number,
) =>
  method.freeFrom !== null && itemsTotal >= method.freeFrom ? 0 : method.price

// The variants to order, with what an order copies from them. A product that
// is not on sale is left out.
export const findVariants = async (db: Db, ids: Array<number>) => {
  const isAsked = sql`${productVariants.id} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`
  const [variants, names] = await db.batch([
    db
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        sku: productVariants.sku,
        color: productVariants.color,
        size: productVariants.size,
        stock: productVariants.stock,
        price: products.price,
      })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(isAsked, eq(products.isActive, true))),
    db
      .selectDistinct({
        productId: productTranslations.productId,
        language: productTranslations.language,
        name: productTranslations.name,
        isDefault: languages.isDefault,
      })
      .from(productTranslations)
      .innerJoin(languages, eq(languages.code, productTranslations.language))
      .innerJoin(
        productVariants,
        eq(productVariants.productId, productTranslations.productId),
      )
      .where(isAsked),
  ])
  return new Map(
    variants.map((variant) => [
      variant.id,
      {
        ...variant,
        names: namesJson(
          names.filter(({ productId }) => productId === variant.productId),
        ),
      },
    ]),
  )
}
export type Variants = Awaited<ReturnType<typeof findVariants>>
