import { beforeEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { MAX_IMAGE_BYTES } from 'shopdesk-shared/images'
import { MAX_UPLOADS_PER_DAY } from '../src/lib/images'
import {
  createBrand,
  createCategory,
  createLanguages,
  createProduct,
  request,
  send,
  signInAs,
  withCookie,
} from './helpers'

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
])
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
const WEBP = new TextEncoder().encode('RIFF1234WEBPVP8 ')

const upload = (cookie: string, bytes: Uint8Array, type = 'image/png') =>
  request('/api/products/images', {
    method: 'POST',
    headers: { cookie, 'content-type': type },
    body: bytes,
  })

type Uploaded = { image: { key: string; url: string } }
const uploaded = async (cookie: string) =>
  (await (await upload(cookie, PNG)).json<Uploaded>()).image

const storedFiles = async () => (await env.UPLOADS.list()).objects.length

let cookie: string
beforeEach(async () => {
  cookie = (await signInAs('moderator')).cookie
})

describe('POST /api/products/images', () => {
  it('stores an image, which anyone can then open', async () => {
    for (const [bytes, type, extension] of [
      [PNG, 'image/png', 'png'],
      [JPEG, 'image/jpeg', 'jpg'],
      [WEBP, 'image/webp', 'webp'],
    ] as const) {
      const response = await upload(cookie, bytes, type)
      expect(response.status).toBe(201)
      const { image } = await response.json<Uploaded>()
      expect(image.key).toMatch(
        new RegExp(`^uploads/[0-9a-f-]{36}\\.${extension}$`),
      )

      const file = await request(image.url)
      expect(file.status).toBe(200)
      expect(file.headers.get('content-type')).toBe(type)
      expect(file.headers.get('x-content-type-options')).toBe('nosniff')
      expect(new Uint8Array(await file.arrayBuffer())).toEqual(
        new Uint8Array(bytes),
      )
    }
  })

  it('refuses a file by its content, whatever it says it is', async () => {
    const script = new TextEncoder().encode('<svg><script>alert(1)</script>')
    for (const bytes of [script, new Uint8Array(), PNG.slice(0, 4)]) {
      const response = await upload(cookie, bytes, 'image/png')
      expect(response.status).toBe(415)
      expect(await response.json()).toEqual({ error: 'unsupported_image' })
    }
    expect(await storedFiles()).toBe(0)
  })

  it('refuses a file that is too large', async () => {
    const large = new Uint8Array(MAX_IMAGE_BYTES + 1)
    large.set(PNG)
    const response = await upload(cookie, large)
    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'payload_too_large' })
    expect(await storedFiles()).toBe(0)
  })

  it('stops at the daily limit, which counts only the uploads of today', async () => {
    const fill = (count: number, createdAt: string) =>
      env.DB.prepare(
        'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?) INSERT INTO uploads SELECT ? || i, ? FROM n',
      )
        .bind(count, createdAt, createdAt)
        .run()
    await fill(5, '2026-01-01T00:00:00.000Z')
    await fill(MAX_UPLOADS_PER_DAY - 1, new Date().toISOString())

    expect((await upload(cookie, PNG)).status).toBe(201)
    const response = await upload(cookie, PNG)
    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ error: 'upload_limit' })
    expect(await storedFiles()).toBe(1)
  })
})

describe('GET /api/images/:file', () => {
  it('answers 404 for a file that is not there', async () => {
    const response = await request('/api/images/nothing.png')
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'not_found' })
  })
})

describe('the images of a product', () => {
  const variants = [
    { color: 'red' as const, size: null, sku: 'BAG-RED', stock: 1 },
    { color: 'navy' as const, size: null, sku: 'BAG-NAVY', stock: 1 },
  ]
  type Body = {
    product: {
      id: number
      images: Array<{ key: string; color: string | null; url: string }>
    }
  }
  const patch = (id: number, body: unknown) =>
    send('PATCH', `/api/products/${id}`, { cookie, body })
  const imagesIn = async (response: Response) => {
    expect(response.status).toBeLessThan(300)
    return (await response.json<Body>()).product.images.map((image) => [
      image.key,
      image.color,
    ])
  }

  beforeEach(createLanguages)

  it('are saved with a new product, in their order, and sent by the list', async () => {
    const [first, second] = [await uploaded(cookie), await uploaded(cookie)]
    const response = await send('POST', '/api/products', {
      cookie,
      body: {
        translations: { en: { name: 'Bag' } },
        categoryId: (await createCategory()).id,
        brandId: (await createBrand()).id,
        audience: 'unisex',
        price: 100,
        variants,
        images: [{ key: second.key, color: 'red' }, { key: first.key }],
      },
    })
    expect(response.status).toBe(201)
    const images = [
      { ...second, color: 'red' },
      { ...first, color: null },
    ]
    expect((await response.json<Body>()).product.images).toEqual(images)

    const list = await request('/api/products', withCookie(cookie))
    const { data } = await list.json<{ data: Array<Body['product']> }>()
    expect(data[0].images).toEqual(images)
  })

  it('change as a whole, and stay when they are not sent', async () => {
    const { id } = await createProduct({ variants })
    const [a, b] = [await uploaded(cookie), await uploaded(cookie)]
    await patch(id, { images: [{ key: a.key }, { key: b.key }] })
    expect(await imagesIn(await patch(id, { price: 5 }))).toEqual([
      [a.key, null],
      [b.key, null],
    ])
    expect(
      await imagesIn(
        await patch(id, { images: [{ key: b.key, color: 'navy' }] }),
      ),
    ).toEqual([[b.key, 'navy']])
    expect(await imagesIn(await patch(id, { images: [] }))).toEqual([])
  })

  it('lose a color that the product does not come in', async () => {
    const { id } = await createProduct({ variants })
    const [a, b] = [await uploaded(cookie), await uploaded(cookie)]
    const images = [
      { key: a.key, color: 'red' },
      { key: b.key, color: 'pink' },
    ]
    expect(await imagesIn(await patch(id, { images }))).toEqual([
      [a.key, 'red'],
      [b.key, null],
    ])
    // The color goes later, without the images being sent
    expect(
      await imagesIn(
        await patch(id, {
          variants: [{ color: 'navy', sku: 'BAG-NAVY', stock: 1 }],
        }),
      ),
    ).toEqual([
      [a.key, null],
      [b.key, null],
    ])
  })

  it('must be uploads, or already the images of the product', async () => {
    const { id } = await createProduct({ variants })
    const demo = 'demo/bag-red.svg'
    const refused = await patch(id, {
      images: [{ key: (await uploaded(cookie)).key }, { key: demo }],
    })
    expect(refused.status).toBe(400)
    expect(await refused.json()).toEqual({
      error: 'invalid_request',
      fields: ['images.1.key'],
    })

    await env.DB.prepare(
      'INSERT INTO product_images (product_id, key) VALUES (?, ?)',
    )
      .bind(id, demo)
      .run()
    const response = await patch(id, { images: [{ key: demo }] })
    expect((await response.json<Body>()).product.images).toEqual([
      { key: demo, color: null, url: `/${demo}` },
    ])
  })

  it('may be 10 at most, each one once', async () => {
    const { id } = await createProduct({ variants })
    const { key } = await uploaded(cookie)
    const twice = await patch(id, { images: [{ key }, { key }] })
    expect(twice.status).toBe(400)
    const many = Array.from({ length: 11 }, (_, n) => ({ key: `uploads/${n}` }))
    expect((await patch(id, { images: many })).status).toBe(400)
  })
})
