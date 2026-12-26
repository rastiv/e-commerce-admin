import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import { ROLE_IDS } from 'e-commerce-shared/roles'

// Timestamps are ISO 8601 text, in the same format as
// Date.prototype.toISOString(), such as '2026-12-26T09:30:00.000Z'. Text in
// this format sorts in time order, and the API sends it as it is.
const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`

const timestamps = {
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at')
    .notNull()
    .default(now)
    .$onUpdate(() => new Date().toISOString()),
}

export const users = sqliteTable(
  'users',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // Stored in lower case. The API lowercases it before every write and
    // lookup, so the unique index also ignores case.
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    address: text('address'),
    phone: text('phone'),
    role: text('role', { enum: ROLE_IDS }).notNull(),
    avatar: text('avatar'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    // Marks a seeded demo account. What visitors may not change on it is
    // decided with the login and users routes (see CLAUDE.md).
    isDefault: integer('is_default', { mode: 'boolean' })
      .notNull()
      .default(false),
    ...timestamps,
  },
  (table) => [
    // Also enforce the roles in the database, not only in TypeScript
    check(
      'users_role_check',
      sql.raw(
        `${table.role.name} IN (${ROLE_IDS.map((r) => `'${r}'`).join(', ')})`,
      ),
    ),
  ],
)

export type UserRow = typeof users.$inferSelect

// One row per signed-in browser. The cookie holds a random token, and the
// row is found by the token's SHA-256 hash, so a copy of the database
// cannot be used to sign in.
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // Moves forward as the session is used (see src/auth/session.ts)
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull().default(now),
  },
  // To find and delete a user's sessions, for example when the user is
  // deleted or deactivated
  (table) => [index('sessions_user_id_idx').on(table.userId)],
)

export type SessionRow = typeof sessions.$inferSelect

export const GENDERS = ['male', 'female'] as const

// The shop's customers. They do not sign in to this app, so they have no
// password. The list is small enough to sort without indexes, which would
// add to the writes of every insert and of the nightly restore.
export const customers = sqliteTable(
  'customers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // Stored in lower case, as in users
    email: text('email').notNull().unique(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    // An ISO 3166-1 alpha-2 code from e-commerce-shared/countries
    country: text('country').notNull(),
    city: text('city').notNull(),
    address: text('address'),
    phone: text('phone'),
    gender: text('gender', { enum: GENDERS }),
    // A date without a time, as 'YYYY-MM-DD'
    birthDate: text('birth_date'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    check(
      'customers_gender_check',
      sql.raw(
        `${table.gender.name} IS NULL OR ${table.gender.name} IN (${GENDERS.map((g) => `'${g}'`).join(', ')})`,
      ),
    ),
  ],
)

export type CustomerRow = typeof customers.$inferSelect

// The brands of the shop's products. Not translated: a brand has one name.
export const brands = sqliteTable(
  'brands',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    url: text('url'),
    description: text('description'),
    ...timestamps,
  },
  // One brand per name, whatever the case, so "puma" cannot sit next to
  // "Puma". NOCASE folds only ASCII letters, like LIKE.
  (table) => [
    uniqueIndex('brands_name_unique').on(sql`${table.name} COLLATE NOCASE`),
  ],
)

export type BrandRow = typeof brands.$inferSelect
