import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { COLOR_IDS } from 'shopdesk-shared/colors'
import { CURRENCY_CODES, DEFAULT_CURRENCY } from 'shopdesk-shared/currencies'
import { DISCOUNT_TYPES } from 'shopdesk-shared/discounts'
import {
  DEFAULT_RETURN_DAYS,
  ORDER_EVENTS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from 'shopdesk-shared/orders'
import { ROLE_IDS } from 'shopdesk-shared/roles'
import type { CustomerSegment } from 'shopdesk-shared/customers'
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core'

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

// The shop's customers: who has an account in it, and who ordered as a guest,
// recognised by the email. One table for both, so a guest who registers keeps
// the row and its orders. They do not sign in to this app, so they have no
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
    phone: text('phone'),
    gender: text('gender', { enum: GENDERS }),
    // A date without a time, as 'YYYY-MM-DD'
    birthDate: text('birth_date'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    ...timestamps,
    // NULL for a guest
    registeredAt: text('registered_at'),
    // When they agreed to get advertising, or NULL without a consent
    marketingConsentAt: text('marketing_consent_at'),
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

// Where a registered customer gets their orders. A guest has none here: the
// address of an order is in the order, which copies it.
export const customerAddresses = sqliteTable(
  'customer_addresses',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    // Who gets it, not always the customer
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    phone: text('phone'),
    // An ISO 3166-1 alpha-2 code from shopdesk-shared/countries
    country: text('country').notNull(),
    city: text('city').notNull(),
    postalCode: text('postal_code'),
    // None for a customer who collects from an office in the city
    address: text('address'),
    isDefault: integer('is_default', { mode: 'boolean' })
      .notNull()
      .default(false),
  },
  (table) => [
    index('customer_addresses_customer_id_index').on(table.customerId),
    // At most one default for each customer
    uniqueIndex('customer_addresses_default_index')
      .on(table.customerId)
      .where(sql`${table.isDefault} = 1`),
  ],
)

export type CustomerAddressRow = typeof customerAddresses.$inferSelect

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

// The languages that the catalog's content is written in, such as product
// and category names. The interface has its own, fixed languages, in the
// client's translation files: a language added here translates the catalog,
// and the interface shows it in English until it has files of its own.
export const languages = sqliteTable(
  'languages',
  {
    // A BCP 47 language tag, such as 'en' or 'bg'
    code: text('code').primaryKey(),
    // Named in itself, such as English or Български
    name: text('name').notNull(),
    // The language every item must have, and that the app shows where an
    // item lacks the one asked for
    isDefault: integer('is_default', { mode: 'boolean' })
      .notNull()
      .default(false),
    // An inactive language keeps its translations but leaves the forms
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    // The order of the languages in the forms
    position: integer('position').notNull().default(0),
    ...timestamps,
  },
  // At most one default language. The API keeps one.
  (table) => [
    uniqueIndex('languages_default_unique')
      .on(table.isDefault)
      .where(sql`${table.isDefault} = 1`),
  ],
)

export type LanguageRow = typeof languages.$inferSelect

// The catalog's categories, in two levels: main categories, such as Shoes,
// and their subcategories, such as Running. Their names and descriptions
// are in category_translations.
export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // NULL for a main category. A subcategory's parent is a main category,
    // which the API checks, as SQLite cannot. The key keeps a category with
    // subcategories from being deleted.
    parentId: integer('parent_id').references(
      (): AnySQLiteColumn => categories.id,
    ),
    // The order among the categories of the same parent, the same in every
    // language. The positions of one level need not follow on from each
    // other: only their order counts.
    position: integer('position').notNull().default(0),
    ...timestamps,
  },
  // A level in its order. It also serves the lookups by parent alone.
  (table) => [
    index('categories_parent_position_idx').on(table.parentId, table.position),
  ],
)

export type CategoryRow = typeof categories.$inferSelect

// A category's name and description in one language, one row per
// language. The default language is required, which the API checks. Where
// a value is missing in a language, the app shows the default one.
//
// A name is unique under its parent in each language. The API checks that,
// as this table does not know the parent.
export const categoryTranslations = sqliteTable(
  'category_translations',
  {
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    // A language with translations cannot be deleted
    language: text('language')
      .notNull()
      .references(() => languages.code),
    name: text('name').notNull(),
    description: text('description'),
    // The name in lower case, to search and sort by. SQLite's lower(), LIKE
    // and NOCASE fold only ASCII letters, so "Обувки" would not match
    // "обувки". The API and the seed script fill it in.
    search: text('search').notNull(),
  },
  (table) => [primaryKey({ columns: [table.categoryId, table.language] })],
)

export type CategoryTranslationRow = typeof categoryTranslations.$inferSelect

// The shop's products. Their names and descriptions are in
// product_translations, and their colors, sizes and stock in
// product_variants.
export const products = sqliteTable(
  'products',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // The main category, such as Shoes. The API checks that it is a main
    // one. Its subcategories are in product_subcategories. The keys keep a
    // category or a brand with products from being deleted.
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id),
    brandId: integer('brand_id')
      .notNull()
      .references(() => brands.id),
    // Who it is for. A field of the product, not a level of the category
    // tree.
    audience: text('audience', { enum: AUDIENCE_IDS }).notNull(),
    // In euro cents, as a whole number, so sums are exact. The same for
    // every color and size.
    price: integer('price').notNull(),
    // An inactive product stays in the admin panel but is not for sale
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    index('products_category_id_idx').on(table.categoryId),
    index('products_brand_id_idx').on(table.brandId),
    check(
      'products_audience_check',
      sql.raw(
        `${table.audience.name} IN (${AUDIENCE_IDS.map((a) => `'${a}'`).join(', ')})`,
      ),
    ),
    check('products_price_check', sql.raw(`${table.price.name} >= 0`)),
  ],
)

export type ProductRow = typeof products.$inferSelect

// A product's name and description in one language, in the same way as
// category_translations. Two products may have the same name: the SKU
// tells them apart.
export const productTranslations = sqliteTable(
  'product_translations',
  {
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    language: text('language')
      .notNull()
      .references(() => languages.code),
    name: text('name').notNull(),
    description: text('description'),
    // The name in lower case, to search and sort by
    search: text('search').notNull(),
  },
  (table) => [primaryKey({ columns: [table.productId, table.language] })],
)

// The subcategories a product is also in, none or several, such as Running
// and Hiking boots. They may be under any main category. The API checks
// that they are subcategories.
export const productSubcategories = sqliteTable(
  'product_subcategories',
  {
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.categoryId] }),
    // To find the products of a subcategory
    index('product_subcategories_category_id_idx').on(table.categoryId),
  ],
)

// What is in stock: one row per color and size of a product, such as red
// in 42. Every product has at least one. One that comes in no colors or no
// sizes, such as a bottle, has NULL there.
export const productVariants = sqliteTable(
  'product_variants',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    // An id from shopdesk-shared/colors. The API checks it, so a new color
    // needs no migration.
    color: text('color', { enum: COLOR_IDS }),
    // As it is written on the label, such as 42.5 or XL
    size: text('size'),
    // The shop's own code for this color and size. In upper case, so
    // the unique index also ignores case.
    sku: text('sku').notNull().unique(),
    stock: integer('stock').notNull().default(0),
    // The order of the colors and sizes, as text sorts XL before XS
    position: integer('position').notNull().default(0),
  },
  (table) => [
    // Each color and size once. An index takes two NULLs for different
    // values, so they count as empty texts here. CASE and not ifnull(), as
    // drizzle-kit splits an expression at its commas.
    uniqueIndex('product_variants_color_size_unique').on(
      table.productId,
      sql`CASE WHEN ${table.color} IS NULL THEN '' ELSE ${table.color} END`,
      sql`CASE WHEN ${table.size} IS NULL THEN '' ELSE ${table.size} END`,
    ),
    check('product_variants_stock_check', sql.raw(`${table.stock.name} >= 0`)),
  ],
)

export type ProductVariantRow = typeof productVariants.$inferSelect

// The images of a product, up to 10. The first one stands for the product in
// the list.
export const productImages = sqliteTable(
  'product_images',
  {
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    // Where the file is: uploads/<name> in R2, or demo/<name>, a static file
    // of the client. src/lib/images.ts turns it into an address.
    key: text('key').notNull(),
    // The color it shows, one that the product comes in, or NULL for an
    // image of the whole product
    color: text('color', { enum: COLOR_IDS }),
    position: integer('position').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.productId, table.key] })],
)

// Every upload since the last restore, also one that no product uses. It
// counts them for the daily limit, and tells the API which files exist.
export const uploads = sqliteTable('uploads', {
  key: text('key').primaryKey(),
  createdAt: timestamps.createdAt,
})

// The shop's settings, in one row: its id can only be SETTINGS_ID. The
// migration that creates the table adds the row.
export const SETTINGS_ID = 1

export const settings = sqliteTable(
  'settings',
  {
    id: integer('id').primaryKey(),
    shopName: text('shop_name').notNull(),
    email: text('email'),
    phone: text('phone'),
    address: text('address'),
    // A code from shopdesk-shared/currencies. Prices have no currency of
    // their own. The API checks it, so a new one needs no migration.
    currency: text('currency', { enum: CURRENCY_CODES })
      .notNull()
      .default(DEFAULT_CURRENCY),
    ...timestamps,
    // In hundredths of a percent, so 20% is 2000. The prices include it.
    vatRate: integer('vat_rate').notNull().default(2000),
    vatNumber: text('vat_number'),
    // The payment methods are a fixed list, as each needs code of its own in
    // a real shop. The fee is in cents.
    cashOnDeliveryActive: integer('cash_on_delivery_active', {
      mode: 'boolean',
    })
      .notNull()
      .default(true),
    cashOnDeliveryFee: integer('cash_on_delivery_fee').notNull().default(0),
    // Active only with an IBAN and its holder, which the API checks
    bankTransferActive: integer('bank_transfer_active', { mode: 'boolean' })
      .notNull()
      .default(false),
    bankHolder: text('bank_holder'),
    iban: text('iban'),
    cardActive: integer('card_active', { mode: 'boolean' })
      .notNull()
      .default(false),
    // From the delivery. New orders keep a copy.
    returnDays: integer('return_days').notNull().default(DEFAULT_RETURN_DAYS),
  },
  (table) => [
    check(
      'settings_one_row_check',
      sql.raw(`${table.id.name} = ${SETTINGS_ID}`),
    ),
  ],
)

export type SettingsRow = typeof settings.$inferSelect

// How an order can be delivered. The names are in
// shipping_method_translations.
export const shippingMethods = sqliteTable('shipping_methods', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  // In cents
  price: integer('price').notNull(),
  // An order of at least this total, in cents, ships free. NULL for never.
  freeFrom: integer('free_from'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  // Only the order of the positions counts: they may have gaps
  position: integer('position').notNull().default(0),
  ...timestamps,
})

// One row per language, as for the categories. The default language is
// required, which the API checks.
export const shippingMethodTranslations = sqliteTable(
  'shipping_method_translations',
  {
    methodId: integer('method_id')
      .notNull()
      .references(() => shippingMethods.id, { onDelete: 'cascade' }),
    // A language with translations cannot be deleted
    language: text('language')
      .notNull()
      .references(() => languages.code),
    name: text('name').notNull(),
    description: text('description'),
  },
  (table) => [primaryKey({ columns: [table.methodId, table.language] })],
)

const oneOf = (column: AnySQLiteColumn, values: ReadonlyArray<string>) =>
  sql.raw(`${column.name} IN (${values.map((v) => `'${v}'`).join(', ')})`)

// Promo codes. The rules are described in shopdesk-shared/discounts.
export const discounts = sqliteTable(
  'discounts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // In upper case
    code: text('code').notNull().unique(),
    // For the staff only: what the campaign is about
    description: text('description'),
    type: text('type', { enum: DISCOUNT_TYPES }).notNull(),
    // A whole percent, or cents
    value: integer('value').notNull(),
    // What the items must cost at least, in cents. NULL for no minimum.
    minTotal: integer('min_total'),
    // Who may use it. An empty list is everyone.
    segments: text('segments', { mode: 'json' })
      .$type<Array<CustomerSegment>>()
      .notNull()
      .default([]),
    // NULL for no limit in each of these
    startsAt: text('starts_at'),
    endsAt: text('ends_at'),
    maxUses: integer('max_uses'),
    oncePerCustomer: integer('once_per_customer', { mode: 'boolean' })
      .notNull()
      .default(false),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    // How many orders use it, without the cancelled ones. Kept here so the
    // check below can refuse the last use to the second of two orders, as
    // with the stock.
    usedCount: integer('used_count').notNull().default(0),
    ...timestamps,
  },
  (table) => [
    check('discounts_type_check', oneOf(table.type, DISCOUNT_TYPES)),
    check(
      'discounts_value_check',
      sql.raw(
        `${table.value.name} > 0 AND (${table.type.name} <> 'percent' OR ${table.value.name} <= 100)`,
      ),
    ),
    check(
      'discounts_uses_check',
      sql.raw(
        `${table.usedCount.name} >= 0 AND (${table.maxUses.name} IS NULL OR ${table.usedCount.name} <= ${table.maxUses.name})`,
      ),
    ),
  ],
)

export type DiscountRow = typeof discounts.$inferSelect

// An order keeps a copy of what it was made with: the prices, the currency,
// the VAT rate, the names and the address. A later change of a product, a
// customer or the settings then changes no old order.
export const orders = sqliteTable(
  'orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // A customer with orders cannot be deleted
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id),
    status: text('status', { enum: ORDER_STATUSES }).notNull().default('new'),
    paymentMethod: text('payment_method', { enum: PAYMENT_METHODS }).notNull(),
    // Follows from the totals below (paymentStatusOf in
    // shopdesk-shared/orders), and is kept to filter by
    paymentStatus: text('payment_status', { enum: PAYMENT_STATUSES })
      .notNull()
      .default('unpaid'),
    // Who gets it, and where
    email: text('email').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    phone: text('phone'),
    country: text('country').notNull(),
    city: text('city').notNull(),
    // None for an order that is picked up
    address: text('address'),
    // The method may be deleted: its names stay
    shippingMethodId: integer('shipping_method_id').references(
      () => shippingMethods.id,
      { onDelete: 'set null' },
    ),
    // By language, the default one first
    shippingNames: text('shipping_names', { mode: 'json' })
      .$type<Record<string, string>>()
      .notNull(),
    currency: text('currency', { enum: CURRENCY_CODES }).notNull(),
    // In hundredths of a percent, as in the settings
    vatRate: integer('vat_rate').notNull(),
    // In cents. The total is the sum of the first three, less discountTotal.
    itemsTotal: integer('items_total').notNull(),
    shippingPrice: integer('shipping_price').notNull(),
    paymentFee: integer('payment_fee').notNull(),
    total: integer('total').notNull(),
    // What was paid for the returned items, so less their share of the discount
    returnedTotal: integer('returned_total').notNull().default(0),
    paidTotal: integer('paid_total').notNull().default(0),
    refundedTotal: integer('refunded_total').notNull().default(0),
    // How long it can be returned after the delivery
    returnDays: integer('return_days').notNull(),
    note: text('note'),
    // The name and the email in lower case (src/lib/search.ts)
    search: text('search').notNull(),
    // Goes up with each change. A change made from an old version is
    // refused, so two people cannot return the same item twice.
    version: integer('version').notNull().default(1),
    ...timestamps,
    // When each step last happened, NULL for one that did not. The whole
    // history is in order_events.
    processedAt: text('processed_at'),
    packedAt: text('packed_at'),
    shippedAt: text('shipped_at'),
    deliveredAt: text('delivered_at'),
    cancelledAt: text('cancelled_at'),
    returnedAt: text('returned_at'),
    paidAt: text('paid_at'),
    refundedAt: text('refunded_at'),
    postalCode: text('postal_code'),
    // A discount with orders cannot be deleted. The rest is a copy.
    discountId: integer('discount_id').references(() => discounts.id),
    discountCode: text('discount_code'),
    discountType: text('discount_type', { enum: DISCOUNT_TYPES }),
    discountValue: integer('discount_value'),
    discountTotal: integer('discount_total').notNull().default(0),
  },
  (table) => [
    index('orders_customer_id_index').on(table.customerId),
    // The dashboard reads one period, and the list starts with the newest
    index('orders_created_at_index').on(table.createdAt),
    // Most orders have none, and those cost no index write
    index('orders_discount_id_index')
      .on(table.discountId)
      .where(sql`discount_id IS NOT NULL`),
    check('orders_status_check', oneOf(table.status, ORDER_STATUSES)),
    check(
      'orders_payment_method_check',
      oneOf(table.paymentMethod, PAYMENT_METHODS),
    ),
    check(
      'orders_payment_status_check',
      oneOf(table.paymentStatus, PAYMENT_STATUSES),
    ),
  ],
)

export type OrderRow = typeof orders.$inferSelect

export const orderItems = sqliteTable(
  'order_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    // The variant may be deleted: the copies below stay
    variantId: integer('variant_id').references(() => productVariants.id, {
      onDelete: 'set null',
    }),
    // The product's name by language, the default one first
    names: text('names', { mode: 'json' })
      .$type<Record<string, string>>()
      .notNull(),
    sku: text('sku').notNull(),
    color: text('color', { enum: COLOR_IDS }),
    size: text('size'),
    // For one piece, in cents
    price: integer('price').notNull(),
    quantity: integer('quantity').notNull(),
    // How many of them came back
    returnedQuantity: integer('returned_quantity').notNull().default(0),
  },
  (table) => [
    index('order_items_order_id_index').on(table.orderId),
    // Deleting a variant looks for its order items
    index('order_items_variant_id_index').on(table.variantId),
    check(
      'order_items_quantity_check',
      sql.raw(
        `${table.quantity.name} > 0 AND ${table.returnedQuantity.name} BETWEEN 0 AND ${table.quantity.name}`,
      ),
    ),
  ],
)

export type OrderItemRow = typeof orderItems.$inferSelect

// What a step of the history says besides its name
export type OrderEventDetails = {
  // The money of a new order, a payment, a refund or a return, in cents
  amount?: number
  // The pieces that came back
  items?: Array<{ sku: string; quantity: number }>
  // The fields that an edit changed
  fields?: Array<string>
}

// The history of an order. Rows are only added, in the same transaction as
// the change itself, so the two never differ.
export const orderEvents = sqliteTable(
  'order_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: text('type', { enum: ORDER_EVENTS }).notNull(),
    // Who did it. NULL for the customer or the shop itself, such as a card
    // payment. The user may be deleted: the name stays.
    userId: integer('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    userName: text('user_name'),
    details: text('details', { mode: 'json' }).$type<OrderEventDetails>(),
    createdAt: timestamps.createdAt,
  },
  (table) => [
    index('order_events_order_id_index').on(table.orderId),
    // Only the events that move money, which the journal of payments reads.
    // SQLite uses it for a query with this very condition (isPayment).
    index('order_events_payments_index')
      .on(table.createdAt)
      .where(sql`${table.type} IN ('paid', 'refunded')`),
    check('order_events_type_check', oneOf(table.type, ORDER_EVENTS)),
  ],
)
