import { beforeEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { LANGUAGE_CODES } from 'shopdesk-shared/languages'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'shopdesk-shared/roles'
import {
  createBrand,
  createCategory,
  createLanguages,
  createProduct,
  send,
  signInAs,
} from './helpers'
import type { Role } from 'shopdesk-shared/roles'

type Named = { id: number; name: string }
type Variant = {
  id: number
  color: string | null
  size: string | null
  sku: string
  stock: number
}
type Product = {
  id: number
  name: string
  description: string | null
  category: Named
  subcategories: Array<Named>
  brand: Named
  audience: string
  price: number
  isActive: boolean
  stock: number
  variants: Array<Variant>
  missingLanguages: Array<string>
  createdAt: string
  updatedAt: string
}
type ProductBody = {
  product: Product & {
    translations: Record<string, { name: string; description: string | null }>
  }
}
type ListBody = { data: Array<Product>; total: number }

let shoes: number
let running: number
let hiking: number
let brandId: number

// Two main categories, each with a subcategory, and a brand
beforeEach(async () => {
  await createLanguages()
  shoes = (
    await createCategory({
      translations: { en: { name: 'Shoes' }, bg: { name: 'Обувки' } },
    })
  ).id
  const outdoor = (
    await createCategory({ translations: { en: { name: 'Outdoor' } } })
  ).id
  running = (
    await createCategory({
      parentId: shoes,
      translations: { en: { name: 'Running' }, bg: { name: 'Бягане' } },
    })
  ).id
  hiking = (
    await createCategory({
      parentId: outdoor,
      translations: { en: { name: 'Hiking boots' } },
    })
  ).id
  brandId = (await createBrand({ name: 'Trailforge' })).id
})

const signInAsAdmin = async () => (await signInAs('administrator')).cookie

const validBody = () => ({
  categoryId: shoes,
  subcategoryIds: [hiking, running],
  brandId,
  audience: 'men',
  price: 13900,
  translations: {
    en: { name: 'Ridge shoes', description: 'Deep lugs.' },
    bg: { name: 'Обувки Ridge' },
  },
  variants: [
    { size: '42', sku: 'rid-42', stock: 3 },
    { size: '43', sku: 'RID-43', stock: 0 },
  ],
})

const countOf = async (table: string) =>
  (
    await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{
      n: number
    }>()
  )?.n

describe('products routes, by role', () => {
  const can = (role: Role, permission: string) =>
    (ROLE_PERMISSIONS[role] as ReadonlyArray<string>).includes(permission)

  it.each(ROLE_IDS)('let %s do exactly what its role allows', async (role) => {
    const { cookie } = await signInAs(role)
    const target = await createProduct({ categoryId: shoes, brandId })

    const calls: Array<[string, string, string, unknown?]> = [
      ['view_products', 'GET', '/api/products'],
      ['view_products', 'GET', `/api/products/${target.id}`],
      ['add_product', 'POST', '/api/products', validBody()],
      ['edit_product', 'PATCH', `/api/products/${target.id}`, { price: 100 }],
      ['delete_product', 'DELETE', `/api/products/${target.id}`],
    ]
    for (const [permission, method, path, body] of calls) {
      const response = await send(method, path, { cookie, body })
      const label = `${role} ${method} ${path}`
      if (can(role, permission)) {
        expect(response.status, label).toBeLessThan(300)
      } else {
        expect(response.status, label).toBe(403)
      }
    }
  })
})

describe('GET /api/products', () => {
  const list = async (cookie: string, query = '') => {
    const response = await send('GET', `/api/products${query}`, { cookie })
    expect(response.status, query).toBe(200)
    return await response.json<ListBody>()
  }
  const names = (body: ListBody) => body.data.map((row) => row.name)

  let otherBrandId: number
  beforeEach(async () => {
    otherBrandId = (await createBrand({ name: 'alder' })).id
    await createProduct({
      categoryId: shoes,
      subcategoryIds: [hiking, running],
      brandId,
      audience: 'men',
      price: 13900,
      translations: {
        en: { name: 'Ridge', description: 'Deep lugs.' },
        bg: { name: 'Обувки Хребет' },
      },
      variants: [
        { color: 'red', size: '42', sku: 'RID-42', stock: 3 },
        { color: 'navy', size: '42', sku: 'RID-43', stock: 4 },
      ],
    })
    await createProduct({
      categoryId: shoes,
      brandId: otherBrandId,
      audience: 'women',
      price: 9900,
      isActive: false,
      translations: { en: { name: 'Anvil' } },
      variants: [{ size: null, sku: 'ANV_1', stock: 0 }],
    })
  })

  it('sends the names in the language asked for, with the fallback', async () => {
    const cookie = await signInAsAdmin()
    const body = await list(cookie, '?lang=bg')
    expect(body.total).toBe(2)
    expect(body.data[0]).toEqual({
      id: 1,
      name: 'Обувки Хребет',
      description: 'Deep lugs.',
      category: { id: shoes, name: 'Обувки' },
      // In the order of the tree, whatever the order they were added in
      subcategories: [
        { id: running, name: 'Бягане' },
        { id: hiking, name: 'Hiking boots' },
      ],
      brand: { id: brandId, name: 'Trailforge' },
      audience: 'men',
      price: 13900,
      isActive: true,
      stock: 7,
      variants: [
        { id: 1, color: 'red', size: '42', sku: 'RID-42', stock: 3 },
        { id: 2, color: 'navy', size: '42', sku: 'RID-43', stock: 4 },
      ],
      images: [],
      missingLanguages: [],
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    })
    expect(body.data[1]).toMatchObject({
      name: 'Anvil',
      subcategories: [],
      stock: 0,
      missingLanguages: ['bg'],
    })
    expect(names(await list(cookie))).toEqual(['Ridge', 'Anvil'])
  })

  it('searches the names, whatever the case, and the SKUs', async () => {
    const cookie = await signInAsAdmin()
    const search = async (q: string, lang = 'en') =>
      names(await list(cookie, `?lang=${lang}&q=${encodeURIComponent(q)}`))
    expect(await search('RIDG')).toEqual(['Ridge'])
    expect(await search('хРЕБ', 'bg')).toEqual(['Обувки Хребет'])
    expect(await search('rid-43')).toEqual(['Ridge'])
    // _ is matched as itself
    expect(await search('_')).toEqual(['Anvil'])
    expect(await search('nothing')).toEqual([])
  })

  it('filters, with the total of what matches', async () => {
    const cookie = await signInAsAdmin()
    for (const [query, expected] of [
      [`categoryId=${shoes}`, ['Ridge', 'Anvil']],
      [`categoryId=${running}`, ['Ridge']],
      [`categoryId=${hiking}`, ['Ridge']],
      ['categoryId=999', []],
      [`brandId=${otherBrandId}`, ['Anvil']],
      ['audience=men', ['Ridge']],
      ['color=navy', ['Ridge']],
      ['color=pink', []],
      ['active=false', ['Anvil']],
      ['active=true', ['Ridge']],
      ['inStock=true', ['Ridge']],
      ['inStock=false', ['Anvil']],
      // Both ends are included
      ['minPrice=9900&maxPrice=13900', ['Ridge', 'Anvil']],
      ['minPrice=9901', ['Ridge']],
      ['maxPrice=13899', ['Anvil']],
      ['maxPrice=0', []],
      [`categoryId=${shoes}&audience=women&inStock=true`, []],
    ] as const) {
      const body = await list(cookie, `?${query}`)
      expect(names(body), query).toEqual(expected)
      expect(body.total, query).toBe(expected.length)
    }
  })

  it('sorts and pages', async () => {
    const cookie = await signInAsAdmin()
    for (const sort of ['name', 'brand', 'price', 'stock']) {
      const body = await list(cookie, `?sort=${sort}`)
      expect(names(body), sort).toEqual(['Anvil', 'Ridge'])
    }
    const page = await list(cookie, '?sort=price&order=desc&limit=1&page=2')
    expect(names(page)).toEqual(['Anvil'])
    expect(page.total).toBe(2)
  })

  it('answers 400 for a filter it does not know', async () => {
    const cookie = await signInAsAdmin()
    for (const query of [
      'sort=sku',
      'audience=dogs',
      'color=mauve',
      'inStock=1',
      'minPrice=-1',
      'maxPrice=9.5',
    ]) {
      const response = await send('GET', `/api/products?${query}`, { cookie })
      expect(response.status, query).toBe(400)
    }
  })
})

describe('GET /api/products/:id', () => {
  it('sends the sizes in their order and every translation', async () => {
    const cookie = await signInAsAdmin()
    const { id } = await createProduct({
      categoryId: shoes,
      brandId,
      translations: { en: { name: 'Tee' }, bg: { name: 'Тениска' } },
      variants: [
        { size: 'S', sku: 'TEE-S', stock: 1 },
        { size: 'M', sku: 'TEE-M', stock: 2 },
        { size: 'L', sku: 'TEE-L', stock: 3 },
      ],
    })
    const response = await send('GET', `/api/products/${id}?lang=bg`, {
      cookie,
    })
    const { product } = await response.json<ProductBody>()
    expect(product.name).toBe('Тениска')
    expect(product.variants.map((variant) => variant.size)).toEqual([
      'S',
      'M',
      'L',
    ])
    expect(product.translations).toEqual({
      en: { name: 'Tee', description: null },
      bg: { name: 'Тениска', description: null },
    })
  })

  it('answers 404 for a product that is not there', async () => {
    const cookie = await signInAsAdmin()
    for (const id of ['999', 'x', '0']) {
      const response = await send('GET', `/api/products/${id}`, { cookie })
      expect(response.status).toBe(404)
    }
  })
})

describe('POST /api/products', () => {
  const create = (cookie: string, body: unknown) =>
    send('POST', '/api/products', { cookie, body })

  it('adds a product with its sizes, subcategories and translations', async () => {
    const cookie = await signInAsAdmin()
    const response = await create(cookie, validBody())
    expect(response.status).toBe(201)
    const { product } = await response.json<ProductBody>()
    expect(product).toMatchObject({
      name: 'Ridge shoes',
      category: { id: shoes },
      subcategories: [{ id: running }, { id: hiking }],
      brand: { id: brandId },
      price: 13900,
      isActive: true,
      stock: 3,
      variants: [
        // In upper case
        { size: '42', sku: 'RID-42', stock: 3 },
        { size: '43', sku: 'RID-43', stock: 0 },
      ],
      translations: { bg: { name: 'Обувки Ridge', description: null } },
    })
  })

  it('takes several colors, each in the same sizes', async () => {
    const cookie = await signInAsAdmin()
    const variants = [
      { color: 'red', size: '42', sku: 'RED-42', stock: 1 },
      { color: 'red', size: '43', sku: 'RED-43', stock: 2 },
      { color: 'blue', size: '42', sku: 'BLUE-42', stock: 3 },
    ]
    const response = await create(cookie, { ...validBody(), variants })
    expect(response.status).toBe(201)
    expect((await response.json<ProductBody>()).product.variants).toEqual(
      variants.map((variant) => ({ id: expect.any(Number), ...variant })),
    )
  })

  it('takes a product with no sizes and no subcategories', async () => {
    const cookie = await signInAsAdmin()
    const response = await create(cookie, {
      ...validBody(),
      subcategoryIds: undefined,
      variants: [{ sku: 'BOTTLE', stock: 1 }],
    })
    expect(response.status).toBe(201)
    const { product } = await response.json<ProductBody>()
    expect(product.subcategories).toEqual([])
    expect(product.variants).toMatchObject([
      { color: null, size: null, sku: 'BOTTLE' },
    ])
  })

  // D1 binds at most 100 parameters in a query
  it('takes 200 variants and every language there can be', async () => {
    const cookie = await signInAsAdmin()
    await env.DB.batch(
      LANGUAGE_CODES.map((code) =>
        env.DB.prepare(
          'INSERT OR IGNORE INTO languages (code, name) VALUES (?, ?)',
        ).bind(code, code),
      ),
    )
    const response = await create(cookie, {
      ...validBody(),
      translations: Object.fromEntries(
        LANGUAGE_CODES.map((code) => [code, { name: `Name ${code}` }]),
      ),
      variants: Array.from({ length: 200 }, (_, index) => ({
        size: String(index),
        sku: `SKU-${index}`,
        stock: index,
      })),
    })
    expect(response.status).toBe(201)
    const { product } = await response.json<ProductBody>()
    expect(product.variants).toHaveLength(200)
    expect(Object.keys(product.translations)).toHaveLength(
      LANGUAGE_CODES.length,
    )
  })

  it('checks the fields', async () => {
    const cookie = await signInAsAdmin()
    const size = (value: string | null, sku: string, extra = {}) => ({
      size: value,
      sku,
      stock: 1,
      ...extra,
    })
    for (const [changes, field] of [
      [{ categoryId: running }, 'categoryId'],
      [{ categoryId: 999 }, 'categoryId'],
      [{ subcategoryIds: [shoes] }, 'subcategoryIds'],
      [{ subcategoryIds: [running, 999] }, 'subcategoryIds'],
      [{ brandId: 999 }, 'brandId'],
      [{ audience: 'dogs' }, 'audience'],
      [{ price: 19.99 }, 'price'],
      [{ price: -1 }, 'price'],
      [{ translations: { bg: { name: 'Обувки' } } }, 'translations.en.name'],
      [
        { translations: { en: { name: 'Shoes' }, de: { name: 'Schuhe' } } },
        'translations.de',
      ],
      [{ variants: [] }, 'variants'],
      [{ variants: [size('42', 'A B')] }, 'variants.0.sku'],
      [{ variants: [size('42', 'AAA', { stock: -1 })] }, 'variants.0.stock'],
      [{ variants: [size('42', 'AAA', { id: 1 })] }, 'variants.0.id'],
      [{ variants: [size('m', 'AAA'), size('M', 'BBB')] }, 'variants.1.size'],
      [{ variants: [size('S', 'AAA'), size(null, 'BBB')] }, 'variants.1.size'],
      [{ variants: [size('S', 'aaa'), size('M', 'AAA')] }, 'variants.1.sku'],
      [
        { variants: [size('S', 'AAA', { color: 'mauve' })] },
        'variants.0.color',
      ],
      // The same color and size twice, or a color on only some of them
      [
        {
          variants: [
            size('S', 'AAA', { color: 'red' }),
            size('S', 'BBB', { color: 'red' }),
          ],
        },
        'variants.1.size',
      ],
      [
        { variants: [size('S', 'AAA', { color: 'red' }), size('M', 'BBB')] },
        'variants.1.color',
      ],
    ] as const) {
      const response = await create(cookie, { ...validBody(), ...changes })
      const label = JSON.stringify(changes)
      expect(response.status, label).toBe(400)
      expect(await response.json(), label).toEqual({
        error: 'invalid_request',
        fields: [field],
      })
    }
    expect(await countOf('products')).toBe(0)
  })

  it('answers 409 sku_taken for the SKU of another product, and adds nothing', async () => {
    const cookie = await signInAsAdmin()
    await createProduct({
      categoryId: shoes,
      brandId,
      variants: [{ size: '42', sku: 'RID-43', stock: 1 }],
    })
    const response = await create(cookie, validBody())
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: 'sku_taken',
      fields: ['variants.1.sku'],
    })
    expect(await countOf('products')).toBe(1)
    expect(await countOf('product_variants')).toBe(1)
  })
})

describe('PATCH /api/products/:id', () => {
  const update = (cookie: string, id: number, body: unknown) =>
    send('PATCH', `/api/products/${id}`, { cookie, body })

  const setUp = async () => {
    const cookie = await signInAsAdmin()
    const response = await send('POST', '/api/products', {
      cookie,
      body: validBody(),
    })
    const { product } = await response.json<ProductBody>()
    return { cookie, product }
  }

  it('changes only what is sent', async () => {
    const { cookie, product } = await setUp()
    const response = await update(cookie, product.id, {
      price: 9900,
      isActive: false,
    })
    expect(response.status).toBe(200)
    const body = await response.json<ProductBody>()
    expect(body.product).toEqual({
      ...product,
      price: 9900,
      isActive: false,
      updatedAt: expect.any(String),
    })
  })

  it('changes, adds and removes translations', async () => {
    const { cookie, product } = await setUp()
    const response = await update(cookie, product.id, {
      translations: { en: { name: 'Ridge 2' }, bg: null },
    })
    const body = await response.json<ProductBody>()
    expect(body.product.translations).toEqual({
      en: { name: 'Ridge 2', description: null },
    })
    expect(body.product.missingLanguages).toEqual(['bg'])

    const refused = await update(cookie, product.id, {
      translations: { en: null },
    })
    expect(refused.status).toBe(400)
  })

  it('keeps only the allowed formatting of a description', async () => {
    const { cookie, product } = await setUp()
    const describeAs = (description: string) =>
      update(cookie, product.id, {
        translations: { en: { name: 'Ridge', description } },
      })
    const saved = async (description: string) =>
      (await (await describeAs(description)).json<ProductBody>()).product
        .description

    expect(
      await saved(
        '<p onclick="x()">Deep <strong>lugs</strong><script>x()</script></p>',
      ),
    ).toBe('<p>Deep <strong>lugs</strong></p>')
    // No text is no description
    expect(await saved('<p> </p>')).toBeNull()
    // The tags do not count towards the length
    const longest = `<p><strong>${'a'.repeat(2000)}</strong></p>`
    expect(await saved(longest)).toBe(longest)
    expect((await describeAs(`<p>${'a'.repeat(2001)}</p>`)).status).toBe(400)
  })

  it('replaces the subcategories', async () => {
    const { cookie, product } = await setUp()
    const response = await update(cookie, product.id, {
      subcategoryIds: [hiking, hiking],
    })
    const body = await response.json<ProductBody>()
    expect(body.product.subcategories).toEqual([
      { id: hiking, name: 'Hiking boots' },
    ])
  })

  it('changes, adds, removes and reorders the sizes, which keep their ids', async () => {
    const { cookie, product } = await setUp()
    const [first, second] = product.variants
    const response = await update(cookie, product.id, {
      variants: [
        { size: '41', sku: 'RID-41', stock: 9 },
        { ...first, stock: 1 },
      ],
    })
    const { variants } = (await response.json<ProductBody>()).product
    expect(variants).toEqual([
      {
        id: expect.any(Number),
        color: null,
        size: '41',
        sku: 'RID-41',
        stock: 9,
      },
      { ...first, stock: 1 },
    ])
    expect(variants[0].id).toBeGreaterThan(second.id)
  })

  it('lets two sizes swap their size and SKU', async () => {
    const { cookie, product } = await setUp()
    const [first, second] = product.variants
    const variants = [
      { ...first, size: second.size, sku: second.sku },
      { ...second, size: first.size, sku: first.sku },
    ]
    const response = await update(cookie, product.id, { variants })
    expect(response.status).toBe(200)
    expect((await response.json<ProductBody>()).product.variants).toEqual(
      variants,
    )
  })

  it('refuses the size or the SKU of another product, and changes nothing', async () => {
    const { cookie, product } = await setUp()
    const other = await createProduct({ categoryId: shoes, brandId })
    const theirs = await env.DB.prepare(
      'SELECT id FROM product_variants WHERE product_id = ?',
    )
      .bind(other.id)
      .first<{ id: number }>()

    const takeOver = await update(cookie, product.id, {
      variants: [{ id: theirs?.id, size: '42', sku: 'MINE', stock: 1 }],
    })
    expect(takeOver.status).toBe(400)
    expect(await takeOver.json()).toEqual({
      error: 'invalid_request',
      fields: ['variants.0.id'],
    })

    const taken = await update(cookie, product.id, {
      price: 1,
      variants: [
        // Its own, which is not taken
        { size: '41', sku: product.variants[0].sku, stock: 1 },
        { size: '42', sku: 'tempo-42', stock: 1 },
      ],
    })
    expect(taken.status).toBe(409)
    expect(await taken.json()).toEqual({
      error: 'sku_taken',
      fields: ['variants.1.sku'],
    })

    const response = await send('GET', `/api/products/${product.id}`, {
      cookie,
    })
    expect((await response.json<ProductBody>()).product).toEqual(product)
  })

  it('checks the category and the brand, and answers 404', async () => {
    const { cookie, product } = await setUp()
    const response = await update(cookie, product.id, {
      categoryId: running,
      brandId: 999,
    })
    expect(await response.json()).toEqual({
      error: 'invalid_request',
      fields: ['categoryId', 'brandId'],
    })
    expect((await update(cookie, 999, { price: 1 })).status).toBe(404)
  })
})

describe('DELETE /api/products/:id', () => {
  it('deletes the product with everything that belongs to it', async () => {
    const cookie = await signInAsAdmin()
    const { id } = await createProduct({
      categoryId: shoes,
      brandId,
      subcategoryIds: [running],
    })
    const remove = () => send('DELETE', `/api/products/${id}`, { cookie })
    expect((await remove()).status).toBe(204)
    for (const table of [
      'products',
      'product_translations',
      'product_subcategories',
      'product_variants',
    ]) {
      expect(await countOf(table), table).toBe(0)
    }
    expect((await remove()).status).toBe(404)
  })
})

describe('what a product points to', () => {
  const hasProducts = async (response: Response, count: number) => {
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'has_products', count })
  }

  it('keeps its brand and its categories from being deleted', async () => {
    const cookie = await signInAsAdmin()
    // A main category with no subcategories, which would stop it first
    const { id: main } = await createCategory({
      translations: { en: { name: 'Equipment' } },
    })
    await createProduct({
      categoryId: main,
      brandId,
      subcategoryIds: [running],
    })
    for (const path of [
      `/api/brands/${brandId}`,
      `/api/categories/${main}`,
      `/api/categories/${running}`,
    ]) {
      await hasProducts(await send('DELETE', path, { cookie }), 1)
    }
  })

  it('keeps its categories on their level', async () => {
    const cookie = await signInAsAdmin()
    const { id: main } = await createCategory({
      translations: { en: { name: 'Equipment' } },
    })
    await createProduct({
      categoryId: main,
      brandId,
      subcategoryIds: [running],
    })
    const moveTo = (id: number, parentId: number | null) =>
      send('PATCH', `/api/categories/${id}`, { cookie, body: { parentId } })
    await hasProducts(await moveTo(main, shoes), 1)
    await hasProducts(await moveTo(running, null), 1)
    // Under another main category it is still a subcategory
    expect((await moveTo(running, main)).status).toBe(200)
  })

  it('counts among the translations of a language', async () => {
    const cookie = await signInAsAdmin()
    await createProduct({
      categoryId: shoes,
      brandId,
      translations: { en: { name: 'Tee' }, bg: { name: 'Тениска' } },
    })
    // 2 categories and the product
    const response = await send('DELETE', '/api/languages/bg', { cookie })
    expect(await response.json()).toEqual({
      error: 'has_translations',
      count: 3,
    })

    await createProduct({
      categoryId: shoes,
      brandId,
      variants: [{ size: null, sku: 'OTHER', stock: 0 }],
    })
    // 2 categories and the second product
    const refused = await send('PATCH', '/api/languages/bg', {
      cookie,
      body: { isDefault: true },
    })
    expect(await refused.json()).toEqual({
      error: 'missing_translations',
      count: 3,
    })
  })
})
