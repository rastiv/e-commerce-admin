import { beforeEach, describe, expect, it } from 'vitest'
import { ROLES } from 'shopdesk-shared/roles'
import { MAX_SHIPPING_METHODS } from '../src/shipping/fields'
import { createLanguages, send, signInAs } from './helpers'

const PATH = '/api/shipping-methods'

type Method = {
  id: number
  name: string
  description: string | null
  isActive: boolean
  translations: Record<string, unknown>
}

let cookie: string

beforeEach(async () => {
  ;({ cookie } = await signInAs(ROLES.ADMINISTRATOR))
  await createLanguages()
})

const create = async (name: string, more: object = {}) => {
  const response = await send('POST', PATH, {
    cookie,
    body: { price: 590, translations: { en: { name } }, ...more },
  })
  expect(response.status).toBe(201)
  return (await response.json<{ shippingMethod: Method }>()).shippingMethod
}

const list = async (query = '') => {
  const response = await send('GET', PATH + query, { cookie })
  return (await response.json<{ data: Array<Method> }>()).data
}

describe('shipping methods', () => {
  it('are created last in the list, active and never free', async () => {
    await create('Office')
    const home = await create('Home')
    expect(home).toMatchObject({ price: 590, freeFrom: null, isActive: true })
    expect((await list()).map(({ name }) => name)).toEqual(['Office', 'Home'])
  })

  it('show each value in the language asked for, or in the default', async () => {
    await create('Home', {
      translations: {
        en: { name: 'Home', description: '2 days' },
        bg: { name: 'До адрес' },
      },
    })
    const [method] = await list('?lang=bg')
    expect(method).toMatchObject({ name: 'До адрес', description: '2 days' })
    expect((await list('?lang=de'))[0].name).toBe('Home')
  })

  it('change only the sent keys, and null removes a language', async () => {
    const { id } = await create('Home', {
      freeFrom: 10000,
      translations: { en: { name: 'Home' }, bg: { name: 'До адрес' } },
    })
    const response = await send('PATCH', `${PATH}/${id}`, {
      cookie,
      body: { isActive: false, translations: { bg: null } },
    })
    expect(await response.json()).toMatchObject({
      shippingMethod: {
        isActive: false,
        price: 590,
        freeFrom: 10000,
        translations: { en: { name: 'Home', description: null } },
      },
    })
    expect(Object.keys((await list())[0].translations)).toEqual(['en'])
  })

  it('need the default language, known languages and whole cents', async () => {
    const { id } = await create('Home')
    const refused = async (method: string, path: string, body: object) => {
      const response = await send(method, path, { cookie, body })
      expect(response.status).toBe(400)
      return (await response.json<{ fields: Array<string> }>()).fields
    }
    expect(
      await refused('POST', PATH, {
        price: 1,
        translations: { de: { name: 'Haus' } },
      }),
    ).toEqual(['translations.de', 'translations.en.name'])
    expect(
      await refused('PATCH', `${PATH}/${id}`, { translations: { en: null } }),
    ).toEqual(['translations.en.name'])
    expect(
      await refused('PATCH', `${PATH}/${id}`, { price: 1.5, freeFrom: 0 }),
    ).toEqual(['price', 'freeFrom'])
  })

  it('take a new order of all of them', async () => {
    const a = await create('First')
    const b = await create('Second')
    const c = await create('Third')
    const order = (ids: Array<number>) =>
      send('PUT', `${PATH}/order`, { cookie, body: { ids } })

    expect((await order([c.id, a.id, b.id])).status).toBe(204)
    expect((await list()).map(({ name }) => name)).toEqual([
      'Third',
      'First',
      'Second',
    ])
    // One is missing, or is not there
    expect((await order([a.id, b.id])).status).toBe(400)
    expect((await order([a.id, b.id, 99])).status).toBe(400)
  })

  it('are deleted with their translations', async () => {
    const { id } = await create('Home')
    expect((await send('DELETE', `${PATH}/${id}`, { cookie })).status).toBe(204)
    expect(await list()).toEqual([])
    expect((await send('DELETE', `${PATH}/${id}`, { cookie })).status).toBe(404)
  })

  it('stop at the limit', async () => {
    for (let n = 0; n < MAX_SHIPPING_METHODS; n++) await create(`Method ${n}`)
    const response = await send('POST', PATH, {
      cookie,
      body: { price: 0, translations: { en: { name: 'One more' } } },
    })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'method_limit' })
  })

  it('count as translations of a language, which then cannot be deleted', async () => {
    await create('Home', {
      translations: { en: { name: 'Home' }, bg: { name: 'До адрес' } },
    })
    await create('Office')
    const deleted = await send('DELETE', '/api/languages/bg', { cookie })
    expect(await deleted.json()).toEqual({
      error: 'has_translations',
      count: 1,
    })
    const madeDefault = await send('PATCH', '/api/languages/bg', {
      cookie,
      body: { isDefault: true },
    })
    expect(await madeDefault.json()).toEqual({
      error: 'missing_translations',
      count: 1,
    })
  })
})
