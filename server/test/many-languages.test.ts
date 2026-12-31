import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { LANGUAGE_CODES } from 'shopdesk-shared/languages'
import { ROLES } from 'shopdesk-shared/roles'
import { getDb } from '../src/db'
import { languages } from '../src/db/schema'
import {
  createBrand,
  createCategory,
  createLanguages,
  send,
  signInAs,
} from './helpers'

// D1 binds at most 100 parameters in a query, and an item may have a
// translation in every language there is
let cookie: string

beforeEach(async () => {
  ;({ cookie } = await signInAs(ROLES.ADMINISTRATOR))
  await createLanguages()
  const others = LANGUAGE_CODES.filter((code) => code !== 'en' && code !== 'bg')
  const db = getDb(env.DB)
  for (const [index, code] of others.entries()) {
    await db.insert(languages).values({ code, name: code, position: index + 2 })
  }
})

const translationsNamed = (name: string) =>
  Object.fromEntries(
    LANGUAGE_CODES.map((code) => [
      code,
      { name: `${name} ${code}`, description: `About ${name} ${code}` },
    ]),
  )

const bodies = {
  categories: () => ({}),
  'shipping-methods': () => ({ price: 590 }),
  products: async () => ({
    categoryId: (await createCategory()).id,
    brandId: (await createBrand()).id,
    audience: 'unisex',
    price: 1000,
    variants: [{ sku: 'MANY-1', stock: 1 }],
  }),
}

describe('an item translated into every language', () => {
  it.each(Object.keys(bodies) as Array<keyof typeof bodies>)(
    'is created, changed and cut down to one language: %s',
    async (resource) => {
      const path = `/api/${resource}`
      const save = async (
        method: string,
        url: string,
        body: object,
        status: number,
      ) => {
        const response = await send(method, url, { cookie, body })
        expect(response.status).toBe(status)
        const [item] = Object.values(
          await response.json<
            Record<string, { id: number; translations: object }>
          >(),
        )
        return item
      }

      const first = translationsNamed('First')
      const created = await save(
        'POST',
        path,
        { ...(await bodies[resource]()), translations: first },
        201,
      )
      expect(created.translations).toEqual(first)

      const second = translationsNamed('Second')
      const url = `${path}/${created.id}`
      const changed = await save('PATCH', url, { translations: second }, 200)
      expect(changed.translations).toEqual(second)

      const none = Object.fromEntries(
        LANGUAGE_CODES.filter((code) => code !== 'en').map((code) => [
          code,
          null,
        ]),
      )
      const cut = await save('PATCH', url, { translations: none }, 200)
      expect(cut.translations).toEqual({ en: second.en })
    },
  )
})
