import { beforeEach, describe, expect, it } from 'vitest'
import { ROLE_IDS, ROLE_PERMISSIONS } from 'shopdesk-shared/roles'
import { LANGUAGE_CODES } from 'shopdesk-shared/languages'
import { createCategory, createLanguages, send, signInAs } from './helpers'
import type { Role } from 'shopdesk-shared/roles'

type Language = {
  code: string
  name: string
  isDefault: boolean
  isActive: boolean
  position: number
  translationCount: number
  createdAt: string
  updatedAt: string
}
type LanguageBody = { language: Language }
type ListBody = { data: Array<Language>; total: number }

const signInAsAdmin = async () => (await signInAs('administrator')).cookie

// English, the default, and Bulgarian
beforeEach(async () => {
  await createLanguages()
})

const getLanguage = async (cookie: string, code: string) =>
  (
    await (
      await send('GET', `/api/languages/${code}`, { cookie })
    ).json<LanguageBody>()
  ).language

describe('languages routes, by role', () => {
  const can = (role: Role, permission: string) =>
    (ROLE_PERMISSIONS[role] as ReadonlyArray<string>).includes(permission)

  it.each(ROLE_IDS)('let %s do exactly what its role allows', async (role) => {
    const { cookie } = await signInAs(role)

    const calls: Array<[string, string, string, unknown?]> = [
      ['view_languages', 'GET', '/api/languages'],
      ['view_languages', 'GET', '/api/languages/bg'],
      [
        'add_language',
        'POST',
        '/api/languages',
        { code: 'de', name: 'Deutsch' },
      ],
      ['edit_language', 'PATCH', '/api/languages/bg', { name: 'Bulgarian' }],
      // German is there once the role may add it, and only the
      // administrator may add and order languages
      [
        'edit_language',
        'PUT',
        '/api/languages/order',
        { codes: ['bg', 'en', 'de'] },
      ],
      ['delete_language', 'DELETE', '/api/languages/bg'],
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

describe('GET /api/languages', () => {
  const list = async (cookie: string, query = '') => {
    const response = await send('GET', `/api/languages${query}`, { cookie })
    expect(response.status, query).toBe(200)
    return await response.json<ListBody>()
  }
  const codes = (body: ListBody) => body.data.map((row) => row.code)

  it('lists the languages in their order, with their translation counts', async () => {
    const cookie = await signInAsAdmin()
    await createCategory({
      translations: { en: { name: 'Shoes' }, bg: { name: 'Обувки' } },
    })
    await createCategory({ translations: { en: { name: 'Clothing' } } })

    const body = await list(cookie)
    expect(body.total).toBe(2)
    expect(body.data).toEqual([
      expect.objectContaining({
        code: 'en',
        name: 'English',
        isDefault: true,
        isActive: true,
        position: 0,
        translationCount: 2,
      }),
      expect.objectContaining({
        code: 'bg',
        isDefault: false,
        translationCount: 1,
      }),
    ])
    expect(Object.keys(body.data[0]).sort()).toEqual(
      [
        'code',
        'createdAt',
        'isActive',
        'isDefault',
        'name',
        'position',
        'translationCount',
        'updatedAt',
      ].sort(),
    )
  })

  it('sorts and filters by activity', async () => {
    const cookie = await signInAsAdmin()
    await send('POST', '/api/languages', {
      cookie,
      body: { code: 'de', name: 'Deutsch', isActive: false },
    })

    expect(codes(await list(cookie, '?sort=code'))).toEqual(['bg', 'de', 'en'])
    expect(codes(await list(cookie, '?order=desc'))).toEqual(['de', 'bg', 'en'])
    expect(codes(await list(cookie, '?active=true'))).toEqual(['en', 'bg'])
    expect(codes(await list(cookie, '?active=false'))).toEqual(['de'])

    for (const query of ['?active=yes', '?sort=id']) {
      const response = await send('GET', `/api/languages${query}`, { cookie })
      expect(response.status, query).toBe(400)
    }
  })
})

describe('GET /api/languages/:code', () => {
  it('sends one language, or 404', async () => {
    const cookie = await signInAsAdmin()
    expect((await getLanguage(cookie, 'bg')).name).toBe('Български')

    // Not added, not a known code, or not a code at all
    for (const code of ['de', 'xx', 'BG']) {
      const response = await send('GET', `/api/languages/${code}`, { cookie })
      expect(response.status, code).toBe(404)
    }
  })
})

describe('POST /api/languages', () => {
  const create = (cookie: string, body: unknown) =>
    send('POST', '/api/languages', { cookie, body })

  it('adds an active language after the last one, never as the default', async () => {
    const cookie = await signInAsAdmin()
    const response = await create(cookie, {
      code: 'de',
      name: ' Deutsch ',
      isDefault: true,
    })
    expect(response.status).toBe(201)
    expect((await response.json<LanguageBody>()).language).toMatchObject({
      code: 'de',
      name: 'Deutsch',
      isDefault: false,
      isActive: true,
      position: 2,
      translationCount: 0,
    })
    // The old default keeps its place
    expect((await getLanguage(cookie, 'en')).isDefault).toBe(true)
  })

  it('takes the position and activity it is given', async () => {
    const cookie = await signInAsAdmin()
    const response = await create(cookie, {
      code: 'fr',
      name: 'Français',
      isActive: false,
      position: 10,
    })
    expect((await response.json<LanguageBody>()).language).toMatchObject({
      isActive: false,
      position: 10,
    })
  })

  it('checks the fields', async () => {
    const cookie = await signInAsAdmin()
    for (const [body, field] of [
      [{ name: 'Deutsch' }, 'code'],
      [{ code: 'xx', name: 'Xx' }, 'code'],
      [{ code: 'DE', name: 'Deutsch' }, 'code'],
      [{ code: 'de' }, 'name'],
      [{ code: 'de', name: '  ' }, 'name'],
      [{ code: 'de', name: 'D'.repeat(51) }, 'name'],
      [{ code: 'de', name: 'Deutsch', position: -1 }, 'position'],
      [{ code: 'de', name: 'Deutsch', isActive: 'yes' }, 'isActive'],
    ] as const) {
      const response = await create(cookie, body)
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect(await response.json()).toEqual({
        error: 'invalid_request',
        fields: [field],
      })
    }
  })

  it('answers 409 code_taken for a language that is already there', async () => {
    const cookie = await signInAsAdmin()
    const response = await create(cookie, { code: 'bg', name: 'Bulgarian' })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'code_taken' })
  })
})

describe('PATCH /api/languages/:code', () => {
  const update = (cookie: string, code: string, body: unknown) =>
    send('PATCH', `/api/languages/${code}`, { cookie, body })

  it('changes the name, the position and the activity', async () => {
    const cookie = await signInAsAdmin()
    const before = await getLanguage(cookie, 'bg')
    const response = await update(cookie, 'bg', {
      name: 'Bulgarian',
      position: 5,
      isActive: false,
    })
    expect(response.status).toBe(200)
    const { language } = await response.json<LanguageBody>()
    expect(language).toMatchObject({
      name: 'Bulgarian',
      position: 5,
      isActive: false,
    })
    expect(language.updatedAt > before.updatedAt).toBe(true)
  })

  it('keeps the default language active', async () => {
    const cookie = await signInAsAdmin()
    const response = await update(cookie, 'en', { isActive: false })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'default_language' })
    expect((await getLanguage(cookie, 'en')).isActive).toBe(true)
  })

  it('makes a language the default once everything is translated into it', async () => {
    const cookie = await signInAsAdmin()
    await createCategory({
      translations: { en: { name: 'Shoes' }, bg: { name: 'Обувки' } },
    })
    const clothing = await createCategory({
      translations: { en: { name: 'Clothing' } },
    })

    const missing = await update(cookie, 'bg', { isDefault: true })
    expect(missing.status).toBe(409)
    expect(await missing.json()).toEqual({
      error: 'missing_translations',
      count: 1,
    })

    // The untranslated category goes
    await send('DELETE', `/api/categories/${clothing.id}`, { cookie })
    const made = await update(cookie, 'bg', { isDefault: true })
    expect(made.status).toBe(200)
    expect((await made.json<LanguageBody>()).language.isDefault).toBe(true)
    expect((await getLanguage(cookie, 'en')).isDefault).toBe(false)

    // Asking again changes nothing
    expect((await update(cookie, 'bg', { isDefault: true })).status).toBe(200)
  })

  it('makes only an active language the default', async () => {
    const cookie = await signInAsAdmin()
    await update(cookie, 'bg', { isActive: false })

    const inactive = await update(cookie, 'bg', { isDefault: true })
    expect(inactive.status).toBe(409)
    expect(await inactive.json()).toEqual({ error: 'default_language' })

    // Unless the same request activates it
    const activated = await update(cookie, 'bg', {
      isDefault: true,
      isActive: true,
    })
    expect(activated.status).toBe(200)
    expect((await activated.json<LanguageBody>()).language).toMatchObject({
      isDefault: true,
      isActive: true,
    })
  })

  it('refuses to unset the default, which only changes by setting another', async () => {
    const cookie = await signInAsAdmin()
    const response = await update(cookie, 'en', { isDefault: false })
    expect(response.status).toBe(400)
    expect((await getLanguage(cookie, 'en')).isDefault).toBe(true)
  })

  it('answers 404 for a language that is not there', async () => {
    const cookie = await signInAsAdmin()
    for (const code of ['de', 'xx']) {
      expect((await update(cookie, code, { name: 'X' })).status, code).toBe(404)
    }
  })
})

describe('PUT /api/languages/order', () => {
  const reorder = (cookie: string, codes: unknown) =>
    send('PUT', '/api/languages/order', { cookie, body: { codes } })

  it('sets every position at once and sends the languages in order', async () => {
    const cookie = await signInAsAdmin()
    await send('POST', '/api/languages', {
      cookie,
      body: { code: 'de', name: 'Deutsch' },
    })
    const before = await getLanguage(cookie, 'bg')

    const response = await reorder(cookie, ['de', 'en', 'bg'])
    expect(response.status).toBe(200)
    const body = await response.json<ListBody>()
    expect(body.data.map((row) => [row.code, row.position])).toEqual([
      ['de', 0],
      ['en', 1],
      ['bg', 2],
    ])
    expect(body.total).toBe(3)
    // bg moved from 1 to 2
    expect((await getLanguage(cookie, 'bg')).updatedAt > before.updatedAt).toBe(
      true,
    )
  })

  it('writes only the languages that move', async () => {
    const cookie = await signInAsAdmin()
    const before = await getLanguage(cookie, 'en')
    await reorder(cookie, ['en', 'bg'])
    expect((await getLanguage(cookie, 'en')).updatedAt).toBe(before.updatedAt)
  })

  // One statement, with the codes bound twice and the positions as they
  // are, stays under D1's 100 bound parameters
  it('orders every language there can be', async () => {
    const cookie = await signInAsAdmin()
    for (const code of LANGUAGE_CODES.filter((c) => c !== 'en' && c !== 'bg')) {
      await send('POST', '/api/languages', {
        cookie,
        body: { code, name: code },
      })
    }
    const reversed = [...LANGUAGE_CODES].reverse()

    const response = await reorder(cookie, reversed)
    expect(response.status).toBe(200)
    expect(
      (await response.json<ListBody>()).data.map((row) => row.code),
    ).toEqual(reversed)
  })

  it('needs every language once, and no other', async () => {
    const cookie = await signInAsAdmin()
    for (const codes of [
      ['en'],
      ['en', 'bg', 'de'],
      ['en', 'en'],
      ['en', 'xx'],
      [],
      'en,bg',
    ]) {
      const response = await reorder(cookie, codes)
      expect(response.status, JSON.stringify(codes)).toBe(400)
      // An unknown code fails at its place in the list, such as codes.1
      const { fields } = await response.json<{ fields: Array<string> }>()
      for (const field of fields) expect(field).toMatch(/^codes/)
    }
  })
})

describe('DELETE /api/languages/:code', () => {
  const remove = (cookie: string, code: string) =>
    send('DELETE', `/api/languages/${code}`, { cookie })

  it('deletes a language without translations', async () => {
    const cookie = await signInAsAdmin()
    expect((await remove(cookie, 'bg')).status).toBe(204)
    expect((await remove(cookie, 'bg')).status).toBe(404)
  })

  it('answers 409 has_translations for a language with translations', async () => {
    const cookie = await signInAsAdmin()
    await createCategory({
      translations: { en: { name: 'Shoes' }, bg: { name: 'Обувки' } },
    })

    const response = await remove(cookie, 'bg')
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: 'has_translations',
      count: 1,
    })
  })

  it('answers 409 default_language for the default language', async () => {
    const cookie = await signInAsAdmin()
    const response = await remove(cookie, 'en')
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'default_language' })
  })
})
