import { beforeEach, describe, expect, it } from 'vitest'
import { ROLES } from 'shopdesk-shared/roles'
import { send, signInAs } from './helpers'

let admin: string

beforeEach(async () => {
  admin = (await signInAs(ROLES.ADMINISTRATOR)).cookie
})

const read = async () => {
  const response = await send('GET', '/api/settings', { cookie: admin })
  return (await response.json<{ settings: Record<string, unknown> }>()).settings
}

describe('the settings', () => {
  it('are there from the start, in euros', async () => {
    expect(await read()).toMatchObject({ currency: 'EUR', email: null })
  })

  it('change only the fields that are sent, and drop unknown ones', async () => {
    const before = await read()
    const response = await send('PATCH', '/api/settings', {
      cookie: admin,
      body: {
        currency: 'USD',
        email: ' Shop@Example.com ',
        id: 7,
        createdAt: 'x',
      },
    })
    expect(response.status).toBe(200)
    expect(await read()).toEqual({
      ...before,
      currency: 'USD',
      email: 'shop@example.com',
      updatedAt: expect.any(String),
    })
  })

  it('store an empty text as null', async () => {
    const body = { email: '', phone: ' ', address: '' }
    await send('PATCH', '/api/settings', { cookie: admin, body })
    expect(await read()).toMatchObject({
      email: null,
      phone: null,
      address: null,
    })
  })

  it('refuse what is not valid', async () => {
    const response = await send('PATCH', '/api/settings', {
      cookie: admin,
      // The yen has no hundredths
      body: { shopName: 'S', email: 'shop', currency: 'JPY' },
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'invalid_request',
      fields: ['shopName', 'email', 'currency'],
    })
  })

  it('need an account before they turn on bank transfers', async () => {
    const patch = (body: object) =>
      send('PATCH', '/api/settings', { cookie: admin, body })

    const refused = await patch({ bankTransferActive: true, iban: '' })
    expect(await refused.json()).toEqual({
      error: 'invalid_request',
      fields: ['bankHolder', 'iban'],
    })
    // A wrong check digit
    expect((await patch({ iban: 'BG81BNBG96611020345678' })).status).toBe(400)

    const account = { iban: 'bg80 bnbg 9661 1020 3456 78', bankHolder: 'Shop' }
    expect((await patch({ bankTransferActive: true, ...account })).status).toBe(
      200,
    )
    expect(await read()).toMatchObject({ iban: 'BG80BNBG96611020345678' })
    // Nor can the account go while transfers are on
    expect((await patch({ iban: null })).status).toBe(400)
  })

  it('keep the VAT rate in whole hundredths of a percent', async () => {
    const patch = (vatRate: number) =>
      send('PATCH', '/api/settings', { cookie: admin, body: { vatRate } })
    expect((await patch(950)).status).toBe(200)
    expect(await read()).toMatchObject({ vatRate: 950 })
    expect((await patch(9.5)).status).toBe(400)
    expect((await patch(5001)).status).toBe(400)
  })

  it('keep the days for a return from 1 to 365', async () => {
    const patch = (returnDays: number) =>
      send('PATCH', '/api/settings', { cookie: admin, body: { returnDays } })
    expect(await read()).toMatchObject({ returnDays: 15 })
    expect((await patch(30)).status).toBe(200)
    expect(await read()).toMatchObject({ returnDays: 30 })
    for (const days of [0, 366, 14.5]) {
      expect((await patch(days)).status).toBe(400)
    }
  })

  it('give every role the currency, and nothing else', async () => {
    const { cookie } = await signInAs(ROLES.ACCOUNTANT)
    const response = await send('GET', '/api/settings/currency', {
      cookie,
    })
    expect(await response.json()).toEqual({ currency: 'EUR' })
  })
})
