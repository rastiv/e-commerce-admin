// Renamed: ESLint takes a bare `exports` for CommonJS
import { env, exports as worker } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { getDb } from '../src/db'
import {
  brands,
  categories,
  categoryTranslations,
  customerAddresses,
  customers,
  languages,
  productSubcategories,
  productTranslations,
  productVariants,
  products,
  users,
} from '../src/db/schema'
import { personSearch, toSearch } from '../src/lib/search'
import { hashPassword, verifyPassword } from '../src/auth/password'
import { createSession } from '../src/auth/session'
import { toBase64 } from '../src/lib/encoding'
import { expectDocumented } from './documented'
import type { Color } from 'shopdesk-shared/colors'

export const PASSWORD = 'Correct-Horse-9'

type NewUser = Partial<typeof users.$inferInsert> & { password?: string }

// A hash made with other settings, as an older version of the API might
// have stored it
export const hashWithIterations = async (
  password: string,
  iterations: number,
) => {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  )
  const hash = toBase64(new Uint8Array(bits))
  return ['pbkdf2_sha256', iterations, toBase64(salt), hash].join('$')
}

// A user with a real password hash, so the tests can sign in
export const createUser = async ({
  password = PASSWORD,
  ...values
}: NewUser = {}) => {
  const user = {
    email: 'ada@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    role: 'administrator' as const,
    passwordHash: await hashPassword(password),
    ...values,
  }
  return getDb(env.DB)
    .insert(users)
    .values({ ...user, search: personSearch(user) })
    .returning()
    .get()
}

// Requests go through the Worker's own fetch handler, as in production
export const request = async (path: string, init?: RequestInit) => {
  const response = await worker.default.fetch(
    new Request(`http://localhost${path}`, init),
  )
  // So every test of a documented route tests its documentation too
  await expectDocumented(init?.method ?? 'GET', path, response.clone())
  return response
}

export const postJson = (
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) =>
  request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })

// The session cookie that a response sets, in full
export const sessionSetCookie = (response: Response) =>
  response.headers
    .getSetCookie()
    .find((header) => header.startsWith('__Host-session='))

// The session cookie as the browser sends it back: `__Host-session=<token>`
export const sessionCookie = (response: Response) =>
  sessionSetCookie(response)?.split(';')[0]

// Signs the user in and returns the cookie, as `__Host-session=<token>`.
// The demo has no password login, so this opens the session directly, as
// POST /api/auth/demo does for a demo account.
export const login = async (email: string) => {
  const db = getDb(env.DB)
  const user = await db.select().from(users).where(eq(users.email, email)).get()
  if (!user) throw new Error(`No user with the email ${email}`)
  return `__Host-session=${await createSession(db, user.id)}`
}

export const withCookie = (cookie: string) => ({ headers: { cookie } })

export const countSessions = async () =>
  (
    await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions').first<{
      n: number
    }>()
  )?.n

// A request as the app's own page sends it: the browser adds
// Sec-Fetch-Site to every request, and csrf() needs it for a body-less
// POST, PUT or DELETE
export const send = (
  method: string,
  path: string,
  { cookie, body }: { cookie?: string; body?: unknown } = {},
) =>
  request(path, {
    method,
    headers: {
      'sec-fetch-site': 'same-origin',
      ...(cookie ? { cookie } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

// Signs in a new user with the given role and returns the user and the cookie
export const signInAs = async (
  role: 'administrator' | 'manager' | 'moderator' | 'accountant',
  values: NewUser = {},
) => {
  const email = values.email ?? `${role}@example.com`
  const user = await createUser({ email, role, ...values })
  return { user, cookie: await login(email) }
}

// A registered customer with the required fields filled in. registeredAt:
// null makes a guest.
export const createCustomer = (
  values: Partial<typeof customers.$inferInsert> = {},
) => {
  const customer = {
    email: 'grace@example.com',
    firstName: 'Grace',
    lastName: 'Hopper',
    registeredAt: '2026-01-01T00:00:00.000Z',
    ...values,
  }
  return getDb(env.DB)
    .insert(customers)
    .values({ ...customer, search: personSearch(customer) })
    .returning()
    .get()
}

export const createAddress = (
  values: Pick<typeof customerAddresses.$inferInsert, 'customerId'> &
    Partial<typeof customerAddresses.$inferInsert>,
) =>
  getDb(env.DB)
    .insert(customerAddresses)
    .values({
      firstName: 'Grace',
      lastName: 'Hopper',
      country: 'US',
      city: 'New York',
      isDefault: true,
      citySearch: toSearch(values.city ?? 'New York'),
      ...values,
    })
    .returning()
    .get()

// A brand with the required fields filled in
export const createBrand = (values: Partial<typeof brands.$inferInsert> = {}) =>
  getDb(env.DB)
    .insert(brands)
    .values({ name: 'Acme', ...values })
    .returning()
    .get()

// English, the default language, and Bulgarian, as in the demo data. Each
// test starts with an empty database, so a test with categories adds them.
export const createLanguages = () =>
  getDb(env.DB)
    .insert(languages)
    .values([
      { code: 'en', name: 'English', isDefault: true, position: 0 },
      { code: 'bg', name: 'Български', position: 1 },
    ])
    .run()

type TranslationInput = { name: string; description?: string | null }

// A category with its translations, by language, written as the API writes
// them. The languages must exist.
export const createCategory = async ({
  parentId = null,
  translations = { en: { name: 'Shoes' } },
}: {
  parentId?: number | null
  translations?: Record<string, TranslationInput>
} = {}) => {
  const db = getDb(env.DB)
  const category = await db
    .insert(categories)
    .values({ parentId })
    .returning()
    .get()
  await db
    .insert(categoryTranslations)
    .values(
      Object.entries(translations).map(([language, translation]) => ({
        categoryId: category.id,
        language,
        name: translation.name,
        description: translation.description ?? null,
        search: toSearch(translation.name),
      })),
    )
    .run()
  return category
}

// A product with its translations, variants and subcategories, written as the
// API writes them. The languages must exist. Without a category or a
// brand, it gets new ones.
export const createProduct = async ({
  translations = { en: { name: 'Tempo running shoes' } },
  variants = [{ size: '42', sku: 'TEMPO-42', stock: 5 }],
  subcategoryIds = [],
  categoryId,
  brandId,
  ...values
}: {
  translations?: Record<string, TranslationInput>
  variants?: Array<{
    color?: Color | null
    size: string | null
    sku: string
    stock: number
  }>
  subcategoryIds?: Array<number>
} & Partial<typeof products.$inferInsert> = {}) => {
  const db = getDb(env.DB)
  const product = await db
    .insert(products)
    .values({
      categoryId: categoryId ?? (await createCategory()).id,
      brandId: brandId ?? (await createBrand()).id,
      audience: 'unisex',
      price: 12900,
      ...values,
    })
    .returning()
    .get()
  await db
    .insert(productTranslations)
    .values(
      Object.entries(translations).map(([language, translation]) => ({
        productId: product.id,
        language,
        name: translation.name,
        description: translation.description ?? null,
        search: toSearch(translation.name),
      })),
    )
    .run()
  await db
    .insert(productVariants)
    .values(
      variants.map((variant, position) => ({
        productId: product.id,
        ...variant,
        position,
      })),
    )
    .run()
  if (subcategoryIds.length > 0) {
    await db
      .insert(productSubcategories)
      .values(
        subcategoryIds.map((id) => ({ productId: product.id, categoryId: id })),
      )
      .run()
  }
  return product
}

// Whether the user's stored hash matches the password. The demo has no
// password login, so tests check a password set through the API this way.
export const hasPassword = async (email: string, password: string) => {
  const user = await getDb(env.DB)
    .select()
    .from(users)
    .where(eq(users.email, email))
    .get()
  return user ? await verifyPassword(password, user.passwordHash) : false
}
