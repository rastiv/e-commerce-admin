import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { rateLimitKey, rateLimitOf } from '../src/lib/rate-limit'
import { countSessions, createUser, request, signInAs } from './helpers'

// Each test has addresses of its own, as the counts outlive a test
const from = (
  address: string,
  method: string,
  path: string,
  { cookie, body }: { cookie?: string; body?: unknown } = {},
) =>
  request(path, {
    method,
    headers: {
      'sec-fetch-site': 'same-origin',
      'cf-connecting-ip': address,
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

const signIn = (address: string) =>
  from(address, 'POST', '/api/auth/demo', { body: { role: 'manager' } })

// Uses up a limit without the work of real requests
const useUp = async (
  limit: 'SIGN_IN_LIMIT' | 'CHANGE_LIMIT',
  address: string,
  times: number,
) => {
  for (let i = 0; i < times; i++) await env[limit].limit({ key: address })
}

// The local simulator starts to count anew at each full minute. A test that
// runs across one would get more requests through, so it waits for the next.
const waitForFullWindow = async () => {
  const left = 60_000 - (Date.now() % 60_000)
  if (left < 5_000) await new Promise((done) => setTimeout(done, left + 50))
}
beforeEach(waitForFullWindow, 10_000)

describe('the limit for signing in', () => {
  beforeEach(() => createUser({ role: 'manager', isDefault: true }))

  it('refuses the 11th in a minute, and adds no session', async () => {
    for (let i = 0; i < 10; i++) {
      expect((await signIn('192.0.2.1')).status).toBe(200)
    }

    const refused = await signIn('192.0.2.1')
    expect(refused.status).toBe(429)
    expect(await refused.json()).toEqual({ error: 'too_many_requests' })
    expect(refused.headers.get('retry-after')).toBe('60')
    expect(await countSessions()).toBe(10)
  })

  it('counts each address apart', async () => {
    await useUp('SIGN_IN_LIMIT', '192.0.2.2', 10)
    expect((await signIn('192.0.2.2')).status).toBe(429)
    expect((await signIn('192.0.2.3')).status).toBe(200)
  })
})

describe('the limit for changes', () => {
  it('refuses the 31st in a minute, but still reads and signs out', async () => {
    const { cookie } = await signInAs('administrator')
    const add = (name: string) =>
      from('192.0.2.4', 'POST', '/api/brands', { cookie, body: { name } })

    await useUp('CHANGE_LIMIT', '192.0.2.4', 29)
    expect((await add('Acme')).status).toBe(201)
    expect((await add('Apex')).status).toBe(429)

    const list = await from('192.0.2.4', 'GET', '/api/brands', { cookie })
    expect(list.status).toBe(200)
    expect(await list.json()).toMatchObject({ total: 1 })

    const out = await from('192.0.2.4', 'POST', '/api/auth/logout', { cookie })
    expect(out.status).toBe(204)
  })
})

describe('rateLimitOf', () => {
  it('counts every method that changes something', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(rateLimitOf(method, '/api/orders/1')).toBe('CHANGE_LIMIT')
    }
    expect(rateLimitOf('GET', '/api/orders')).toBeNull()
  })
})

describe('rateLimitKey', () => {
  it('takes an IPv4 address whole', () => {
    expect(rateLimitKey('192.0.2.1')).toBe('192.0.2.1')
  })

  it('takes the network of an IPv6 address, however it is written', () => {
    const network = '2001:db8:0:1'
    expect(rateLimitKey('2001:db8:0:1:aaaa:bbbb:cccc:dddd')).toBe(network)
    expect(rateLimitKey('2001:0DB8:0000:0001::5')).toBe(network)
    expect(rateLimitKey('2001:db8:0:2::5')).not.toBe(network)
    expect(rateLimitKey('2001:db8::5')).toBe('2001:db8:0:0')
    expect(rateLimitKey('::1')).toBe('0:0:0:0')
  })
})
