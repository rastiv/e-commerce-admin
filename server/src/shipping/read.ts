import { asc, eq } from 'drizzle-orm'
import {
  languages,
  shippingMethodTranslations,
  shippingMethods,
} from '../db/schema'
import type { Db } from '../db'
import type { Translation } from '../lib/translations'

// Every method in its order, or one. There are at most
// MAX_SHIPPING_METHODS, so each comes with all its translations, for the
// edit form. The name and description are in the language asked for, or else
// in the default one.
export const findMethods = async (db: Db, lang?: string, id?: number) => {
  const [methods, translations, [fallback]] = await db.batch([
    db
      .select()
      .from(shippingMethods)
      .where(id === undefined ? undefined : eq(shippingMethods.id, id))
      .orderBy(asc(shippingMethods.position), asc(shippingMethods.id)),
    db
      .select()
      .from(shippingMethodTranslations)
      .where(
        id === undefined
          ? undefined
          : eq(shippingMethodTranslations.methodId, id),
      ),
    db
      .select({ code: languages.code })
      .from(languages)
      .where(eq(languages.isDefault, true)),
  ])
  return methods.map((method) => {
    const own: Record<string, Translation | undefined> = Object.fromEntries(
      translations
        .filter(({ methodId }) => methodId === method.id)
        .map(({ language, name, description }) => [
          language,
          { name, description },
        ]),
    )
    const standard = own[fallback.code]
    const asked = own[lang ?? fallback.code]
    return {
      id: method.id,
      name: asked?.name ?? standard?.name ?? '',
      description: asked?.description ?? standard?.description ?? null,
      price: method.price,
      freeFrom: method.freeFrom,
      isActive: method.isActive,
      translations: own as Record<string, Translation>,
      createdAt: method.createdAt,
      updatedAt: method.updatedAt,
    }
  })
}

export const findMethod = async (db: Db, id: number) =>
  (await findMethods(db, undefined, id)).at(0)
