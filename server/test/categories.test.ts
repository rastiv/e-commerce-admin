import { beforeEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'shopdesk-shared/roles'
import { createCategory, createLanguages, send, signInAs } from './helpers'
import type { Role } from 'shopdesk-shared/roles'

type Translation = { name: string; description: string | null }
type Category = Record<string, unknown> & {
  id: number
  parentId: number | null
  position: number
  name: string
  description: string | null
  childCount: number
  missingLanguages: Array<string>
  parent: { id: number; name: string } | null
  updatedAt: string
}
type CategoryBody = {
  category: Category & { translations: Record<string, Translation> }
}
type ListBody = { data: Array<Category>; total: number }
type ErrorBody = { error: string; fields?: Array<string> }

const signInAsAdmin = async () => (await signInAs('administrator')).cookie

const translationsOf = async (categoryId: number) =>
  (
    await env.DB.prepare(
      'SELECT language, name, description, search FROM category_translations WHERE category_id = ? ORDER BY language',
    )
      .bind(categoryId)
      .all()
  ).results

beforeEach(async () => {
  await createLanguages()
})

describe('categories routes, by role', () => {
  const can = (role: Role, permission: string) =>
    (ROLE_PERMISSIONS[role] as ReadonlyArray<string>).includes(permission)

  it.each(ROLE_IDS)('let %s do exactly what its role allows', async (role) => {
    const { cookie } = await signInAs(role)
    const target = await createCategory()

    const calls: Array<[string, string, string, unknown?]> = [
      ['view_categories', 'GET', '/api/categories'],
      ['view_categories', 'GET', `/api/categories/${target.id}`],
      [
        'edit_category',
        'PUT',
        '/api/categories/order',
        { parentId: null, ids: [target.id] },
      ],
      [
        'add_category',
        'POST',
        '/api/categories',
        { translations: { en: { name: 'Clothing' } } },
      ],
      [
        'edit_category',
        'PATCH',
        `/api/categories/${target.id}`,
        { translations: { en: { name: 'Footwear' } } },
      ],
      ['delete_category', 'DELETE', `/api/categories/${target.id}`],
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
})

describe('GET /api/categories', () => {
  const list = async (cookie: string, query = '') => {
    const response = await send('GET', `/api/categories${query}`, { cookie })
    expect(response.status, query).toBe(200)
    return await response.json<ListBody>()
  }
  const names = (body: ListBody) => body.data.map((row) => row.name)

  // Two main categories, one with two subcategories, one of which has no
  // Bulgarian translation
  const seedTree = async () => {
    const shoes = await createCategory({
      translations: {
        en: { name: 'Shoes', description: 'Footwear' },
        bg: { name: 'Обувки' },
      },
    })
    const clothing = await createCategory({
      translations: { en: { name: 'Clothing' }, bg: { name: 'Облекло' } },
    })
    await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Running' }, bg: { name: 'бягане' } },
    })
    await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Pickleball' } },
    })
    return { shoes, clothing }
  }

  it('sends the API fields, without the search column', async () => {
    const cookie = await signInAsAdmin()
    await seedTree()
    const body = await list(cookie)
    expect(body.total).toBe(4)
    expect(Object.keys(body.data[0]).sort()).toEqual(
      [
        'childCount',
        'createdAt',
        'description',
        'id',
        'missingLanguages',
        'name',
        'parent',
        'parentId',
        'position',
        'updatedAt',
      ].sort(),
    )
  })

  it('shows each value in the language asked for, or else in the default one', async () => {
    const cookie = await signInAsAdmin()
    const { shoes } = await seedTree()

    const bg = await list(cookie, '?lang=bg')
    const byId = new Map(bg.data.map((row) => [row.id, row]))
    // The Bulgarian name, and the English description, as there is no
    // Bulgarian one
    expect(byId.get(shoes.id)).toMatchObject({
      name: 'Обувки',
      description: 'Footwear',
      childCount: 2,
      parent: null,
    })
    expect(names(bg)).toContain('Pickleball')
    expect(bg.data.find((row) => row.name === 'бягане')?.parent).toEqual({
      id: shoes.id,
      name: 'Обувки',
    })

    // Without a language, or with one that has no translations, the
    // default language
    for (const query of ['', '?lang=de']) {
      expect(names(await list(cookie, query))).toEqual([
        'Shoes',
        'Clothing',
        'Running',
        'Pickleball',
      ])
    }
  })

  it('names the active languages a category has no translation in', async () => {
    const cookie = await signInAsAdmin()
    const { shoes } = await seedTree()
    await env.DB.prepare(
      "INSERT INTO languages (code, name, position) VALUES ('de', 'Deutsch', 2), ('fr', 'Français', 3)",
    ).run()
    await env.DB.prepare(
      "UPDATE languages SET is_active = 0 WHERE code = 'fr'",
    ).run()

    const byName = new Map(
      (await list(cookie)).data.map((row) => [row.name, row]),
    )
    // In the languages' order, without the inactive French
    expect(byName.get('Pickleball')?.missingLanguages).toEqual(['bg', 'de'])
    expect(byName.get('Shoes')?.missingLanguages).toEqual(['de'])

    const response = await send('GET', `/api/categories/${shoes.id}`, {
      cookie,
    })
    expect(
      (await response.json<CategoryBody>()).category.missingLanguages,
    ).toEqual(['de'])
  })

  it('lists the main categories, or the subcategories of one', async () => {
    const cookie = await signInAsAdmin()
    const { shoes, clothing } = await seedTree()

    expect(names(await list(cookie, '?parentId=none&sort=name'))).toEqual([
      'Clothing',
      'Shoes',
    ])
    expect(
      names(await list(cookie, `?parentId=${shoes.id}&sort=name`)),
    ).toEqual(['Pickleball', 'Running'])
    expect((await list(cookie, `?parentId=${clothing.id}`)).total).toBe(0)
  })

  // SQLite's NOCASE would put every capital Cyrillic letter before every
  // small one
  it('sorts names in the language of the list, whatever their case', async () => {
    const cookie = await signInAsAdmin()
    await seedTree()

    expect(names(await list(cookie, '?lang=bg&sort=name'))).toEqual([
      'Pickleball',
      'бягане',
      'Облекло',
      'Обувки',
    ])
    expect(names(await list(cookie, '?sort=name&order=desc'))).toEqual([
      'Shoes',
      'Running',
      'Pickleball',
      'Clothing',
    ])
  })

  it('searches the names of its language, ignoring the case of Cyrillic', async () => {
    const cookie = await signInAsAdmin()
    await seedTree()

    const upper = await list(cookie, `?lang=bg&q=${encodeURIComponent('ОБУВ')}`)
    expect(names(upper)).toEqual(['Обувки'])
    expect(upper.total).toBe(1)
    // An English name matches in the Bulgarian list only where it is shown
    expect((await list(cookie, '?lang=bg&q=shoes')).total).toBe(0)
    expect((await list(cookie, '?lang=bg&q=pickle')).total).toBe(1)
    expect((await list(cookie, '?q=RUN')).total).toBe(1)
  })

  it('refuses a malformed language or an unknown filter', async () => {
    const cookie = await signInAsAdmin()
    for (const query of ['?lang=BG', '?parentId=root', '?sort=search']) {
      const response = await send('GET', `/api/categories${query}`, { cookie })
      expect(response.status, query).toBe(400)
    }
  })
})

describe('GET /api/categories/:id', () => {
  it('sends one category with all its translations, or 404', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory({
      translations: {
        en: { name: 'Shoes', description: 'Footwear' },
        bg: { name: 'Обувки' },
      },
    })

    const found = await send('GET', `/api/categories/${shoes.id}?lang=bg`, {
      cookie,
    })
    expect(found.status).toBe(200)
    const { category } = await found.json<CategoryBody>()
    expect(category.name).toBe('Обувки')
    expect(category.translations).toEqual({
      en: { name: 'Shoes', description: 'Footwear' },
      bg: { name: 'Обувки', description: null },
    })

    for (const id of ['999', 'abc', '0']) {
      const missing = await send('GET', `/api/categories/${id}`, { cookie })
      expect(missing.status, id).toBe(404)
    }
  })
})

describe('POST /api/categories', () => {
  const create = (cookie: string, body: unknown) =>
    send('POST', '/api/categories', { cookie, body })

  it('creates a main category, trimming and storing an empty description as null', async () => {
    const cookie = await signInAsAdmin()
    const response = await create(cookie, {
      translations: {
        en: { name: '  Shoes ', description: 'Footwear' },
        bg: { name: 'ОБУВКИ', description: '  ' },
      },
      search: 'ignored',
    })
    expect(response.status).toBe(201)
    const { category } = await response.json<CategoryBody>()
    expect(category).toMatchObject({
      name: 'Shoes',
      description: 'Footwear',
      parentId: null,
      parent: null,
      childCount: 0,
    })

    // The API fills in the search column itself
    expect(await translationsOf(category.id)).toEqual([
      { language: 'bg', name: 'ОБУВКИ', description: null, search: 'обувки' },
      {
        language: 'en',
        name: 'Shoes',
        description: 'Footwear',
        search: 'shoes',
      },
    ])
  })

  it('creates a subcategory of a main category', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory()
    const response = await create(cookie, {
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })
    expect(response.status).toBe(201)
    const { category } = await response.json<CategoryBody>()
    expect(category.parent).toEqual({ id: shoes.id, name: 'Shoes' })
  })

  it('needs the default language, and only languages that exist', async () => {
    const cookie = await signInAsAdmin()
    for (const [translations, fields] of [
      [{}, ['translations.en.name']],
      [{ bg: { name: 'Обувки' } }, ['translations.en.name']],
      [{ en: { name: 'Shoes' }, xx: { name: 'Shoes' } }, ['translations.xx']],
    ] as const) {
      const response = await create(cookie, { translations })
      expect(response.status, JSON.stringify(translations)).toBe(400)
      expect(await response.json()).toEqual({
        error: 'invalid_request',
        fields,
      })
    }
  })

  it('refuses a missing parent or a third level', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory()
    const running = await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })

    for (const parentId of [999, running.id]) {
      const response = await create(cookie, {
        parentId,
        translations: { en: { name: 'Trail' } },
      })
      expect(response.status, String(parentId)).toBe(400)
      expect(await response.json()).toEqual({
        error: 'invalid_request',
        fields: ['parentId'],
      })
    }
  })

  it('checks the fields', async () => {
    const cookie = await signInAsAdmin()
    for (const [body, field] of [
      [{}, 'translations'],
      [{ translations: { en: { name: 'S' } } }, 'translations.en.name'],
      [{ translations: { en: {} } }, 'translations.en.name'],
      [
        {
          translations: {
            en: { name: 'Shoes', description: 'x'.repeat(501) },
          },
        },
        'translations.en.description',
      ],
      [{ translations: { EN: { name: 'Shoes' } } }, 'translations.EN'],
      [{ translations: { en: null } }, 'translations.en'],
      [
        { parentId: 'one', translations: { en: { name: 'Shoes' } } },
        'parentId',
      ],
    ] as const) {
      const response = await create(cookie, body)
      expect(response.status, field).toBe(400)
      expect((await response.json<ErrorBody>()).fields, field).toContain(field)
    }
  })

  // Under the same parent, in each language, whatever the case. The same
  // name may appear under another parent.
  it('answers 409 name_taken for a name its parent already has', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory({
      translations: { en: { name: 'Shoes' }, bg: { name: 'Обувки' } },
    })
    const clothing = await createCategory({
      translations: { en: { name: 'Clothing' } },
    })
    await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })

    for (const body of [
      { translations: { en: { name: 'SHOES' } } },
      { translations: { en: { name: 'Footwear' }, bg: { name: 'обувки' } } },
      { parentId: shoes.id, translations: { en: { name: 'running' } } },
    ]) {
      const response = await create(cookie, body)
      expect(response.status, JSON.stringify(body)).toBe(409)
      expect(await response.json()).toEqual({ error: 'name_taken' })
    }

    // Another parent, or the same text in another language
    for (const body of [
      { parentId: clothing.id, translations: { en: { name: 'Running' } } },
      { translations: { en: { name: 'Обувки' } } },
    ]) {
      const response = await create(cookie, body)
      expect(response.status, JSON.stringify(body)).toBe(201)
    }
  })
})

describe('PATCH /api/categories/:id', () => {
  const update = (cookie: string, id: number | string, body: unknown) =>
    send('PATCH', `/api/categories/${id}`, { cookie, body })

  it('adds, changes and removes translations, leaving the others', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory({
      translations: { en: { name: 'Shoes', description: 'Footwear' } },
    })

    const added = await update(cookie, shoes.id, {
      translations: { bg: { name: 'ОБУВКИ' } },
    })
    expect(added.status).toBe(200)
    expect((await added.json<CategoryBody>()).category.translations).toEqual({
      en: { name: 'Shoes', description: 'Footwear' },
      bg: { name: 'ОБУВКИ', description: null },
    })
    expect((await translationsOf(shoes.id))[0]).toMatchObject({
      language: 'bg',
      search: 'обувки',
    })

    const removed = await update(cookie, shoes.id, {
      translations: { bg: null, en: { name: 'Footwear' } },
    })
    expect((await removed.json<CategoryBody>()).category.translations).toEqual({
      en: { name: 'Footwear', description: null },
    })
  })

  it('keeps the default language and refuses an unknown one', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory()

    for (const [translations, field] of [
      [{ en: null }, 'translations.en.name'],
      [{ xx: { name: 'Shoes' } }, 'translations.xx'],
    ] as const) {
      const response = await update(cookie, shoes.id, { translations })
      expect(response.status, field).toBe(400)
      expect((await response.json<ErrorBody>()).fields).toEqual([field])
    }
    expect(await translationsOf(shoes.id)).toHaveLength(1)
  })

  it('moves a category under a main category, or back to the top', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory()
    const sandals = await createCategory({
      translations: { en: { name: 'Sandals' } },
    })

    const moved = await update(cookie, sandals.id, { parentId: shoes.id })
    const { category } = await moved.json<CategoryBody>()
    expect(category.parent).toEqual({ id: shoes.id, name: 'Shoes' })
    expect(category.updatedAt > sandals.updatedAt).toBe(true)

    const back = await update(cookie, sandals.id, { parentId: null })
    expect((await back.json<CategoryBody>()).category.parentId).toBeNull()
  })

  it('refuses itself, a subcategory or a missing category as the parent', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory()
    const clothing = await createCategory({
      translations: { en: { name: 'Clothing' } },
    })
    const running = await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })

    for (const parentId of [clothing.id, running.id, 999]) {
      const response = await update(cookie, clothing.id, { parentId })
      expect(response.status, String(parentId)).toBe(400)
    }
  })

  it('answers 409 has_children for moving a category with subcategories', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory()
    const clothing = await createCategory({
      translations: { en: { name: 'Clothing' } },
    })
    await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })

    const response = await update(cookie, shoes.id, { parentId: clothing.id })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'has_children' })
    // Its own names can still change
    const renamed = await update(cookie, shoes.id, {
      translations: { en: { name: 'Footwear' } },
    })
    expect(renamed.status).toBe(200)
  })

  it('answers 409 name_taken for a new name or a move that clashes', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory()
    const clothing = await createCategory({
      translations: { en: { name: 'Clothing' } },
    })
    await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })
    const running = await createCategory({
      parentId: clothing.id,
      translations: { en: { name: 'Running' } },
    })

    const renamed = await update(cookie, clothing.id, {
      translations: { en: { name: 'shoes' } },
    })
    const moved = await update(cookie, running.id, { parentId: shoes.id })
    for (const response of [renamed, moved]) {
      expect(response.status).toBe(409)
      expect(await response.json()).toEqual({ error: 'name_taken' })
    }

    // Its own name, in another case
    const same = await update(cookie, clothing.id, {
      translations: { en: { name: 'CLOTHING' } },
    })
    expect(same.status).toBe(200)
  })

  it('answers 404 for a category that does not exist', async () => {
    const cookie = await signInAsAdmin()
    const response = await update(cookie, 999, {
      translations: { en: { name: 'Bags' } },
    })
    expect(response.status).toBe(404)
  })
})

describe('the order of categories', () => {
  const create = async (cookie: string, body: unknown) => {
    const response = await send('POST', '/api/categories', { cookie, body })
    expect(response.status).toBe(201)
    return (await response.json<CategoryBody>()).category
  }
  const names = async (cookie: string, query = '') =>
    (
      await (
        await send('GET', `/api/categories?sort=position${query}`, { cookie })
      ).json<ListBody>()
    ).data.map((row) => row.name)
  const reorder = (cookie: string, body: unknown) =>
    send('PUT', '/api/categories/order', { cookie, body })
  const positionsOf = async () =>
    (
      await env.DB.prepare(
        'SELECT id, position, updated_at AS updatedAt FROM categories ORDER BY id',
      ).all<{ id: number; position: number; updatedAt: string }>()
    ).results

  it('puts a new category last in its level', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await create(cookie, {
      translations: { en: { name: 'Shoes' } },
    })
    const clothing = await create(cookie, {
      translations: { en: { name: 'Clothing' } },
    })
    const running = await create(cookie, {
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })
    expect([shoes.position, clothing.position, running.position]).toEqual([
      0, 1, 0,
    ])
    expect(await names(cookie, '&parentId=none')).toEqual(['Shoes', 'Clothing'])
  })

  it('reorders one level, writing only the categories that move', async () => {
    const cookie = await signInAsAdmin()
    const ids: Array<number> = []
    for (const name of ['Shoes', 'Clothing', 'Outdoor']) {
      ids.push((await create(cookie, { translations: { en: { name } } })).id)
    }
    const sub = await create(cookie, {
      parentId: ids[0],
      translations: { en: { name: 'Running' } },
    })
    // An old time on every row, so a write shows whatever the clock says
    await env.DB.prepare(
      "UPDATE categories SET updated_at = '2026-01-01T00:00:00.000Z'",
    ).run()
    const before = await positionsOf()

    const response = await reorder(cookie, {
      parentId: null,
      ids: [ids[0], ids[2], ids[1]],
    })
    expect(response.status).toBe(204)
    expect(await names(cookie, '&parentId=none')).toEqual([
      'Shoes',
      'Outdoor',
      'Clothing',
    ])

    const after = await positionsOf()
    const changed = after
      .filter((row, index) => row.updatedAt !== before[index].updatedAt)
      .map((row) => row.id)
    expect(changed.sort()).toEqual([ids[1], ids[2]].sort())
    // The subcategories keep their own order
    expect(after.find((row) => row.id === sub.id)?.position).toBe(0)
  })

  it('refuses a list that is not exactly the level', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await create(cookie, {
      translations: { en: { name: 'Shoes' } },
    })
    const clothing = await create(cookie, {
      translations: { en: { name: 'Clothing' } },
    })
    const running = await create(cookie, {
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })

    for (const body of [
      // One missing
      { parentId: null, ids: [shoes.id] },
      // One from another level
      { parentId: null, ids: [shoes.id, clothing.id, running.id] },
      // A main category under a parent
      { parentId: shoes.id, ids: [clothing.id] },
      // A parent with no subcategories, or none at all
      { parentId: 999, ids: [running.id] },
    ]) {
      const response = await reorder(cookie, body)
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect((await response.json<ErrorBody>()).fields).toEqual(['ids'])
    }

    for (const body of [
      { parentId: null, ids: [] },
      { parentId: null, ids: [shoes.id, shoes.id] },
      { ids: [shoes.id, clothing.id] },
      { parentId: null, ids: ['1'] },
    ]) {
      const response = await reorder(cookie, body)
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect((await response.json<ErrorBody>()).error).toBe('invalid_request')
    }
  })

  it('puts a category that moves to another parent last there', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await create(cookie, {
      translations: { en: { name: 'Shoes' } },
    })
    const clothing = await create(cookie, {
      translations: { en: { name: 'Clothing' } },
    })
    await create(cookie, {
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })
    const shorts = await create(cookie, {
      parentId: clothing.id,
      translations: { en: { name: 'Shorts' } },
    })

    const moved = await send('PATCH', `/api/categories/${shorts.id}`, {
      cookie,
      body: { parentId: shoes.id },
    })
    expect((await moved.json<CategoryBody>()).category.position).toBe(1)

    // A change of name keeps its place
    const renamed = await send('PATCH', `/api/categories/${shorts.id}`, {
      cookie,
      body: { translations: { en: { name: 'Running shorts' } } },
    })
    expect((await renamed.json<CategoryBody>()).category.position).toBe(1)
  })
})

describe('DELETE /api/categories/:id', () => {
  const remove = (cookie: string, id: number) =>
    send('DELETE', `/api/categories/${id}`, { cookie })

  it('deletes a category without subcategories, with its translations', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory({
      translations: { en: { name: 'Shoes' }, bg: { name: 'Обувки' } },
    })
    const running = await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })

    expect((await remove(cookie, running.id)).status).toBe(204)
    expect((await remove(cookie, shoes.id)).status).toBe(204)
    expect(await translationsOf(shoes.id)).toEqual([])
    expect((await remove(cookie, shoes.id)).status).toBe(404)
  })

  it('answers 409 has_children for a category with subcategories', async () => {
    const cookie = await signInAsAdmin()
    const shoes = await createCategory()
    await createCategory({
      parentId: shoes.id,
      translations: { en: { name: 'Running' } },
    })

    const response = await remove(cookie, shoes.id)
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'has_children' })
  })
})
