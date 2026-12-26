import { describe, expect, it } from 'vitest'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'e-commerce-shared/roles'
import { createBrand, request, send, signInAs } from './helpers'
import type { Role } from 'e-commerce-shared/roles'

type BrandBody = { brand: Record<string, unknown> & { id: number } }
type ListBody = { data: Array<Record<string, unknown>>; total: number }

const newBrand = {
  name: '  Swiftmark ',
  url: 'https://swiftmark.example.com',
  description: '',
}

const signInAsAdmin = async () => (await signInAs('administrator')).cookie

describe('brands routes, by role', () => {
  const can = (role: Role, permission: string) =>
    (ROLE_PERMISSIONS[role] as ReadonlyArray<string>).includes(permission)

  it.each(ROLE_IDS)('let %s do exactly what its role allows', async (role) => {
    const { cookie } = await signInAs(role)
    const target = await createBrand()

    const calls: Array<[string, string, string, unknown?]> = [
      ['view_brands', 'GET', '/api/brands'],
      ['view_brands', 'GET', `/api/brands/${target.id}`],
      ['add_brand', 'POST', '/api/brands', newBrand],
      ['edit_brand', 'PATCH', `/api/brands/${target.id}`, { name: 'Acme 2' }],
      ['delete_brand', 'DELETE', `/api/brands/${target.id}`],
    ]

    for (const [permission, method, path, body] of calls) {
      const response = await send(method, path, { cookie, body })
      const label = `${role} ${method} ${path}`
      if (can(role, permission)) {
        expect(response.status, label).toBeLessThan(300)
      } else {
        expect(response.status, label).toBe(403)
        expect(await response.json()).toEqual({ error: 'forbidden' })
      }
    }
  })

  it('answer 401 without a session', async () => {
    for (const [method, path] of [
      ['GET', '/api/brands'],
      ['GET', '/api/brands/1'],
      ['POST', '/api/brands'],
      ['PATCH', '/api/brands/1'],
      ['DELETE', '/api/brands/1'],
    ]) {
      const body = method === 'GET' ? undefined : {}
      const response = await send(method, path, { body })
      expect(response.status, `${method} ${path}`).toBe(401)
    }
  })
})

describe('GET /api/brands', () => {
  const list = async (cookie: string, query = '') => {
    const response = await send('GET', `/api/brands${query}`, { cookie })
    expect(response.status).toBe(200)
    return await response.json<ListBody>()
  }

  const seedBrands = async () => {
    await createBrand({ name: 'Pacebird', url: 'https://pacebird.example.com' })
    await createBrand({ name: 'alder & ash' })
    await createBrand({ name: 'Courtline', url: 'https://court.example.com' })
  }

  it('sends the API fields, with the total', async () => {
    const cookie = await signInAsAdmin()
    await seedBrands()
    const body = await list(cookie)
    expect(body.total).toBe(3)
    expect(Object.keys(body.data[0]).sort()).toEqual(
      ['createdAt', 'description', 'id', 'name', 'updatedAt', 'url'].sort(),
    )
  })

  it('sorts names without regard to case', async () => {
    const cookie = await signInAsAdmin()
    await seedBrands()
    const body = await list(cookie, '?sort=name')
    expect(body.data.map((brand) => brand.name)).toEqual([
      'alder & ash',
      'Courtline',
      'Pacebird',
    ])
  })

  it('searches the name and the website, and pages', async () => {
    const cookie = await signInAsAdmin()
    await seedBrands()
    const names = async (query: string) =>
      (await list(cookie, query)).data.map((brand) => brand.name)

    expect(await names('?q=ALDER')).toEqual(['alder & ash'])
    expect(await names('?q=court.example')).toEqual(['Courtline'])
    expect(await names('?sort=name&order=desc&limit=2&page=2')).toEqual([
      'alder & ash',
    ])
  })

  it('refuses an unknown sort column', async () => {
    const cookie = await signInAsAdmin()
    const response = await send('GET', '/api/brands?sort=secret', { cookie })
    expect(response.status).toBe(400)
  })
})

describe('brand details', () => {
  it('create a brand, trimming the name and storing empty texts as null', async () => {
    const cookie = await signInAsAdmin()
    const response = await send('POST', '/api/brands', {
      cookie,
      body: newBrand,
    })
    expect(response.status).toBe(201)
    const { brand } = await response.json<BrandBody>()
    expect(brand).toMatchObject({
      name: 'Swiftmark',
      url: 'https://swiftmark.example.com',
      description: null,
    })

    const read = await send('GET', `/api/brands/${brand.id}`, { cookie })
    expect((await read.json<BrandBody>()).brand.name).toBe('Swiftmark')
  })

  it('refuse a name that another brand has, in any case', async () => {
    const cookie = await signInAsAdmin()
    await createBrand({ name: 'Swiftmark' })
    const response = await send('POST', '/api/brands', {
      cookie,
      body: { name: 'SWIFTMARK' },
    })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'name_taken' })

    const other = await createBrand({ name: 'Other' })
    const patch = await send('PATCH', `/api/brands/${other.id}`, {
      cookie,
      body: { name: 'swiftmark' },
    })
    expect(patch.status).toBe(409)
  })

  it('let a brand keep its own name in another case', async () => {
    const cookie = await signInAsAdmin()
    const brand = await createBrand({ name: 'Swiftmark' })
    const response = await send('PATCH', `/api/brands/${brand.id}`, {
      cookie,
      body: { name: 'SwiftMark' },
    })
    expect(response.status).toBe(200)
  })

  it.each([
    ['a javascript: link', 'javascript:alert(1)'],
    ['an ftp link', 'ftp://files.example.com'],
    ['text that is not a link', 'swiftmark'],
  ])('refuse %s as the website', async (_case, url) => {
    const cookie = await signInAsAdmin()
    const response = await send('POST', '/api/brands', {
      cookie,
      body: { name: 'Swiftmark', url },
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'invalid_request',
      fields: ['url'],
    })
  })

  it('refuse a short name and a long description', async () => {
    const cookie = await signInAsAdmin()
    const response = await send('POST', '/api/brands', {
      cookie,
      body: { name: 'A', description: 'x'.repeat(151) },
    })
    expect(await response.json()).toEqual({
      error: 'invalid_request',
      fields: ['name', 'description'],
    })
  })

  it('change only the fields sent', async () => {
    const cookie = await signInAsAdmin()
    const brand = await createBrand({
      url: 'https://acme.example.com',
      description: 'Shoes',
    })
    const response = await send('PATCH', `/api/brands/${brand.id}`, {
      cookie,
      body: { description: '' },
    })
    const { brand: updated } = await response.json<BrandBody>()
    expect(updated).toMatchObject({
      name: 'Acme',
      url: 'https://acme.example.com',
      description: null,
    })
  })

  it('delete a brand', async () => {
    const cookie = await signInAsAdmin()
    const brand = await createBrand()
    const path = `/api/brands/${brand.id}`
    expect((await send('DELETE', path, { cookie })).status).toBe(204)
    expect((await send('GET', path, { cookie })).status).toBe(404)
    expect((await send('DELETE', path, { cookie })).status).toBe(404)
  })

  it('answer 404 for a missing or malformed id', async () => {
    const cookie = await signInAsAdmin()
    for (const [method, path, body] of [
      ['GET', '/api/brands/999'],
      ['GET', '/api/brands/x1'],
      ['PATCH', '/api/brands/999', { name: 'Nope' }],
      ['PATCH', '/api/brands/999', {}],
      ['DELETE', '/api/brands/-1'],
    ] as Array<[string, string, unknown?]>) {
      const response = await send(method, path, { cookie, body })
      expect(response.status, `${method} ${path}`).toBe(404)
    }
  })

  it('refuse a cross-site delete', async () => {
    const cookie = await signInAsAdmin()
    const brand = await createBrand()
    const response = await request(`/api/brands/${brand.id}`, {
      method: 'DELETE',
      headers: { cookie, 'sec-fetch-site': 'cross-site' },
    })
    expect(response.status).toBe(403)
  })
})
