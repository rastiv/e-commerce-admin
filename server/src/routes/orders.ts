import { Hono } from 'hono'
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  isNull,
  lt,
  lte,
  max,
  or,
  sql,
} from 'drizzle-orm'
import { discountOn, returnedTotalOf } from 'shopdesk-shared/discounts'
import {
  NEXT_STATUSES,
  canReturn,
  isCompleted,
  isReturnOver,
  orderBalance,
  paymentStatusOf,
  returnUntil,
} from 'shopdesk-shared/orders'
import { PERMISSIONS } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import {
  SETTINGS_ID,
  customers,
  discounts,
  languages,
  orderEvents,
  orderItems,
  orders,
  productTranslations,
  productVariants,
  products,
  settings,
  shippingMethodTranslations,
  shippingMethods,
} from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { addUse, findDiscountFor, refusalOf, removeUse } from '../discounts/use'
import { isCheckViolation } from '../lib/db-errors'
import { contains } from '../lib/list'
import { toSearch } from '../lib/search'
import { readId, readJson, readQuery } from '../lib/validation'
import {
  createOrderBody,
  langQuery,
  orderListQuery,
  paymentBody,
  returnBody,
  statusBody,
  updateOrderBody,
} from '../orders/fields'
import { refundDue } from '../orders/refund-due'
import { findMethods } from './shipping-methods'
import type { Context } from 'hono'
import type { BatchItem } from 'drizzle-orm/batch'
import type { SQL } from 'drizzle-orm'
import type {
  OrderEvent,
  OrderStatusFilter,
  PaymentMethod,
} from 'shopdesk-shared/orders'
import type {
  OrderEventDetails,
  OrderItemRow,
  OrderRow,
  SettingsRow,
} from '../db/schema'
import type { DiscountRefusal } from 'shopdesk-shared/discounts'
import type { ApiUser } from '../auth/user'
import type { AppEnv } from '../types'

type Db = ReturnType<typeof getDb>
type Names = Record<string, string>
type Statement = BatchItem<'sqlite'>
type NewItem = { variantId: number; quantity: number }

const fail = (c: Context, error: string, fields?: Array<string>) =>
  c.json({ error, ...(fields?.length ? { fields } : {}) }, 409)
const refuseDiscount = (c: Context, reason: DiscountRefusal) =>
  c.json({ error: 'discount_refused', reason }, 409)
const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)
const invalidFields = (c: Context, fields: Array<string>) =>
  c.json({ error: 'invalid_request', fields }, 400)

// The name in the language asked for, or else in the default one, which
// comes first
const nameIn = (names: Names, lang?: string) =>
  (lang && names[lang]) || Object.values(names)[0]

const sum = (values: Array<number>) => values.reduce((a, b) => a + b, 0)

// What a list and the details of an order both send
const toApiOrder = (order: OrderRow, lang?: string) => ({
  id: order.id,
  // Goes up with each change. Sent back with one, it must still be this.
  version: order.version,
  customerId: order.customerId,
  status: order.status,
  paymentMethod: order.paymentMethod,
  paymentStatus: order.paymentStatus,
  email: order.email,
  firstName: order.firstName,
  lastName: order.lastName,
  phone: order.phone,
  country: order.country,
  city: order.city,
  postalCode: order.postalCode,
  address: order.address,
  shippingMethodId: order.shippingMethodId,
  shippingName: nameIn(order.shippingNames, lang),
  currency: order.currency,
  vatRate: order.vatRate,
  itemsTotal: order.itemsTotal,
  // As it was when it was ordered, or null without one
  discountId: order.discountId,
  discountCode: order.discountCode,
  discountType: order.discountType,
  discountValue: order.discountValue,
  discountTotal: order.discountTotal,
  shippingPrice: order.shippingPrice,
  paymentFee: order.paymentFee,
  total: order.total,
  returnedTotal: order.returnedTotal,
  paidTotal: order.paidTotal,
  refundedTotal: order.refundedTotal,
  // Above 0 is still to be paid, and below 0 is to be refunded
  balance: orderBalance(order),
  returnDays: order.returnDays,
  // The last moment for a return, once it is delivered
  returnUntil: returnUntil(order),
  isCompleted: isCompleted(order),
  note: order.note,
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
  processedAt: order.processedAt,
  packedAt: order.packedAt,
  shippedAt: order.shippedAt,
  deliveredAt: order.deliveredAt,
  cancelledAt: order.cancelledAt,
  returnedAt: order.returnedAt,
  paidAt: order.paidAt,
  refundedAt: order.refundedAt,
})

const orderDetails = async (db: Db, id: number, lang?: string) => {
  const [[order], items, events] = await db.batch([
    db.select().from(orders).where(eq(orders.id, id)),
    db
      .select({ item: orderItems, productId: productVariants.productId })
      .from(orderItems)
      .leftJoin(productVariants, eq(productVariants.id, orderItems.variantId))
      .where(eq(orderItems.orderId, id))
      .orderBy(asc(orderItems.id)),
    db
      .select({
        id: orderEvents.id,
        type: orderEvents.type,
        // null for the customer or the shop itself
        userName: orderEvents.userName,
        details: orderEvents.details,
        createdAt: orderEvents.createdAt,
      })
      .from(orderEvents)
      .where(eq(orderEvents.orderId, id))
      .orderBy(asc(orderEvents.id)),
  ])
  if (!(order as OrderRow | undefined)) return null
  return {
    ...toApiOrder(order, lang),
    items: items.map(({ item, productId }) => ({
      id: item.id,
      // null once the variant is deleted
      variantId: item.variantId,
      productId,
      name: nameIn(item.names, lang),
      sku: item.sku,
      color: item.color,
      size: item.size,
      price: item.price,
      quantity: item.quantity,
      returnedQuantity: item.returnedQuantity,
    })),
    // From the first to the last
    events,
  }
}

// An order with its items, to change them
const readOrder = async (db: Db, id: number) => {
  const [[order], items] = await db.batch([
    db.select().from(orders).where(eq(orders.id, id)),
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
  ])
  return (order as OrderRow | undefined) ? { order, items } : null
}

const readSettings = async (db: Db): Promise<SettingsRow> => {
  const row = await db
    .select()
    .from(settings)
    .where(eq(settings.id, SETTINGS_ID))
    .get()
  if (!row) throw new Error('The settings row is missing')
  return row
}

const isPaymentActive = (method: PaymentMethod, shop: SettingsRow) =>
  ({
    cash_on_delivery: shop.cashOnDeliveryActive,
    bank_transfer: shop.bankTransferActive,
    card: shop.cardActive,
  })[method]

const feeOf = (method: PaymentMethod, shop: SettingsRow) =>
  method === 'cash_on_delivery' ? shop.cashOnDeliveryFee : 0

// The names as one JSON object. The default language's comes first, which
// is where nameIn() looks when a language is missing.
const namesJson = (
  rows: Array<{ language: string; name: string; isDefault: boolean }>,
): Names =>
  Object.fromEntries(
    [...rows]
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
      .map(({ language, name }) => [language, name]),
  )

const findShippingMethod = async (db: Db, id: number) => {
  const [[method], names] = await db.batch([
    db
      .select()
      .from(shippingMethods)
      .where(
        and(eq(shippingMethods.id, id), eq(shippingMethods.isActive, true)),
      ),
    db
      .select({
        language: shippingMethodTranslations.language,
        name: shippingMethodTranslations.name,
        isDefault: languages.isDefault,
      })
      .from(shippingMethodTranslations)
      .innerJoin(
        languages,
        eq(languages.code, shippingMethodTranslations.language),
      )
      .where(eq(shippingMethodTranslations.methodId, id)),
  ])
  return (method as typeof method | undefined)
    ? { ...method, names: namesJson(names) }
    : null
}

const shippingPriceOf = (
  method: { price: number; freeFrom: number | null },
  itemsTotal: number,
) =>
  method.freeFrom !== null && itemsTotal >= method.freeFrom ? 0 : method.price

// The variants to order, with what an order copies from them. A product that
// is not on sale is left out.
const findVariants = async (db: Db, ids: Array<number>) => {
  const isAsked = sql`${productVariants.id} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`
  const [variants, names] = await db.batch([
    db
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        sku: productVariants.sku,
        color: productVariants.color,
        size: productVariants.size,
        stock: productVariants.stock,
        price: products.price,
      })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(isAsked, eq(products.isActive, true))),
    db
      .selectDistinct({
        productId: productTranslations.productId,
        language: productTranslations.language,
        name: productTranslations.name,
        isDefault: languages.isDefault,
      })
      .from(productTranslations)
      .innerJoin(languages, eq(languages.code, productTranslations.language))
      .innerJoin(
        productVariants,
        eq(productVariants.productId, productTranslations.productId),
      )
      .where(isAsked),
  ])
  return new Map(
    variants.map((variant) => [
      variant.id,
      {
        ...variant,
        names: namesJson(
          names.filter(({ productId }) => productId === variant.productId),
        ),
      },
    ]),
  )
}
type Variants = Awaited<ReturnType<typeof findVariants>>

const insertItems = (
  db: Db,
  orderId: number | SQL,
  items: Array<NewItem>,
  variants: Variants,
  guard: SQL = sql`true`,
) => {
  const rows = items.map(({ variantId, quantity }) => {
    const { names, sku, color, size, price } = variants.get(variantId)!
    return { variantId, names, sku, color, size, price, quantity }
  })
  // The columns in the order of the schema, as in routes/products.ts. ->
  // keeps the names JSON.
  return db
    .insert(orderItems)
    .select(
      sql`SELECT NULL, ${orderId}, value ->> 'variantId', value -> 'names', value ->> 'sku', value ->> 'color', value ->> 'size', value ->> 'price', value ->> 'quantity', 0 FROM json_each(${JSON.stringify(rows)}) WHERE ${guard}`,
    )
}

// Takes pieces out of the stock, or puts them back with a number below 0.
// The database refuses a stock below 0, which undoes the whole batch, so two
// orders cannot both take the last piece.
const takeStock = (
  db: Db,
  changes: Array<{ variantId: number | null; quantity: number }>,
  guard: SQL = sql`true`,
): Array<Statement> => {
  const rows = changes.filter(
    ({ variantId, quantity }) => variantId !== null && quantity !== 0,
  )
  if (!rows.length) return []
  const json = JSON.stringify(rows)
  return [
    db
      .update(productVariants)
      .set({
        stock: sql`${productVariants.stock} - (SELECT sum(value ->> 'quantity') FROM json_each(${json}) WHERE value ->> 'variantId' = ${productVariants.id})`,
      })
      .where(
        and(
          sql`${productVariants.id} IN (SELECT value ->> 'variantId' FROM json_each(${json}))`,
          guard,
        ),
      ),
  ]
}

const isOutOfStock = (error: unknown) =>
  isCheckViolation(error, 'product_variants_stock_check')

// Whether the user was looking at an older version than the one that was read
const isStale = (order: OrderRow, version: number | undefined) =>
  version !== undefined && version !== order.version

// True only while the order is still the one that was read
const unchanged = ({ id, version }: OrderRow) =>
  sql`EXISTS (SELECT 1 FROM orders AS current WHERE current.id = ${id} AND current.version = ${version})`

type NewEvent = { type: OrderEvent; user: ApiUser; details?: OrderEventDetails }

const insertEvent = (
  db: Db,
  orderId: number | SQL,
  { type, user, details }: NewEvent,
  guard: SQL = sql`true`,
) =>
  db
    .insert(orderEvents)
    .select(
      sql`SELECT NULL, ${orderId}, ${type}, ${user.id}, ${`${user.firstName} ${user.lastName}`}, ${details ? JSON.stringify(details) : null}, ${new Date().toISOString()} WHERE ${guard}`,
    )

// Changes an order in one transaction, and adds the change to its history.
// The other statements carry the unchanged() guard and run before the version goes up, so if someone else
// changed the order in the meantime, nothing happens and this is false.
const changeOrder = async (
  db: Db,
  order: OrderRow,
  changes: Partial<typeof orders.$inferInsert>,
  event: NewEvent,
  statements: Array<Statement> = [],
): Promise<boolean> => {
  const next = { ...order, ...changes }
  const results = await db.batch([
    ...statements,
    insertEvent(db, order.id, event, unchanged(order)),
    db
      .update(orders)
      .set({
        ...changes,
        paymentStatus: paymentStatusOf(next),
        version: order.version + 1,
      })
      .where(and(eq(orders.id, order.id), eq(orders.version, order.version)))
      .returning({ id: orders.id }),
  ] as unknown as [Statement])
  return (results.at(-1) as Array<unknown>).length > 0
}

const sortColumns = {
  id: [orders.id],
  createdAt: [orders.createdAt],
  customer: [orders.lastName, orders.firstName],
  status: [orders.status],
  paymentStatus: [orders.paymentStatus],
  total: [orders.total],
}
const listQuery = orderListQuery(sortColumns)

export const ordersRoutes = new Hono<AppEnv>()

// isCompleted() from shopdesk-shared/orders in SQL, to filter by it. For these
// two statuses the balance is what is kept less what is paid.
const completed = () =>
  sql`(${orders.status} IN ('delivered', 'partially_returned') AND ${orders.total} - ${orders.returnedTotal} = ${orders.paidTotal} - ${orders.refundedTotal} AND strftime('%Y-%m-%dT%H:%M:%fZ', ${orders.deliveredAt}, '+' || ${orders.returnDays} || ' days') < ${new Date().toISOString()})`

const hasStatus = (status: OrderStatusFilter) => {
  if (status === 'completed') return completed()
  return status === 'delivered'
    ? and(eq(orders.status, status), sql`NOT ${completed()}`)
    : eq(orders.status, status)
}

ordersRoutes.get('/', requirePermission(PERMISSIONS.VIEW_ORDERS), async (c) => {
  const query = readQuery(c, listQuery)
  if (query.response) return query.response
  const { page, limit, sort, order, q, ...filters } = query.data

  // q is the number of an order, with or without #, or a part of the name or
  // the email
  const number = q && /^#?(\d{1,15})$/.exec(q)?.[1]
  const where = and(
    q
      ? or(
          contains(orders.search, toSearch(q)),
          number ? eq(orders.id, Number(number)) : undefined,
        )
      : undefined,
    filters.status ? hasStatus(filters.status) : undefined,
    filters.paymentStatus === undefined
      ? undefined
      : filters.paymentStatus === 'refund_due'
        ? refundDue
        : eq(orders.paymentStatus, filters.paymentStatus),
    filters.customerId ? eq(orders.customerId, filters.customerId) : undefined,
    filters.discountId ? eq(orders.discountId, filters.discountId) : undefined,
    filters.paymentMethod
      ? eq(orders.paymentMethod, filters.paymentMethod)
      : undefined,
    filters.shippingMethodId
      ? eq(orders.shippingMethodId, filters.shippingMethodId)
      : undefined,
    filters.minTotal === undefined
      ? undefined
      : gte(orders.total, filters.minTotal),
    filters.maxTotal === undefined
      ? undefined
      : lte(orders.total, filters.maxTotal),
    // In the format of the column, so that text compares in time order
    filters.from
      ? gte(orders.createdAt, new Date(filters.from).toISOString())
      : undefined,
    filters.to
      ? lt(orders.createdAt, new Date(filters.to).toISOString())
      : undefined,
  )

  const direction = order === 'desc' ? desc : asc
  const db = getDb(c.env.DB)
  const [rows, [totalRow]] = await db.batch([
    db
      .select({
        id: orders.id,
        customerId: orders.customerId,
        firstName: orders.firstName,
        lastName: orders.lastName,
        email: orders.email,
        status: orders.status,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        total: orders.total,
        returnedTotal: orders.returnedTotal,
        paidTotal: orders.paidTotal,
        refundedTotal: orders.refundedTotal,
        returnDays: orders.returnDays,
        deliveredAt: orders.deliveredAt,
        currency: orders.currency,
        discountCode: orders.discountCode,
        // How many pieces, over all the items. orders.id by name, as Drizzle
        // leaves the table out of a query on one table.
        itemCount:
          sql<number>`(SELECT coalesce(sum(item.quantity), 0) FROM order_items AS item WHERE item.order_id = orders.id)`.as(
            'item_count',
          ),
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
      })
      .from(orders)
      .where(where)
      .orderBy(...sortColumns[sort].map(direction), direction(orders.id))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ total: count() }).from(orders).where(where),
  ])
  return c.json({
    data: rows.map(
      ({ paidTotal, refundedTotal, returnDays, deliveredAt, ...row }) => {
        const money = { ...row, paidTotal, refundedTotal }
        return {
          ...row,
          balance: orderBalance(money),
          isCompleted: isCompleted({ ...money, returnDays, deliveredAt }),
        }
      },
    ),
    total: totalRow.total,
  })
})

// What the filters of the list offer: the shipping methods and the codes of the
// discounts, for a role that sees the orders but not the settings or the
// discounts, and the highest total. Before /:id,
// which would take it for a number.
ordersRoutes.get(
  '/filters',
  requirePermission(PERMISSIONS.VIEW_ORDERS),
  async (c) => {
    const query = readQuery(c, langQuery)
    if (query.response) return query.response
    const db = getDb(c.env.DB)
    const [methods, codes, [highest]] = await Promise.all([
      findMethods(db, query.data.lang),
      db
        .select({ id: discounts.id, code: discounts.code })
        .from(discounts)
        .orderBy(discounts.code),
      db.select({ total: max(orders.total) }).from(orders),
    ])
    return c.json({
      shippingMethods: methods.map(({ id, name }) => ({ id, name })),
      discounts: codes,
      maxTotal: highest.total ?? 0,
    })
  },
)

ordersRoutes.get(
  '/:id',
  requirePermission(PERMISSIONS.VIEW_ORDERS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const query = readQuery(c, langQuery)
    if (query.response) return query.response
    const order = await orderDetails(getDb(c.env.DB), id, query.data.lang)
    return order ? c.json({ order }) : notFound(c)
  },
)

ordersRoutes.post('/', requirePermission(PERMISSIONS.ADD_ORDER), async (c) => {
  const body = await readJson(c, createOrderBody)
  if (body.response) return body.response
  const {
    items,
    customerId,
    email,
    marketingConsent,
    discountCode,
    shippingMethodId,
    ...values
  } = body.data

  const db = getDb(c.env.DB)
  const [known, method, shop, variants] = await Promise.all([
    db
      .select({
        id: customers.id,
        email: customers.email,
        isActive: customers.isActive,
      })
      .from(customers)
      .where(
        email === undefined
          ? eq(customers.id, customerId!)
          : eq(customers.email, email),
      )
      .get(),
    findShippingMethod(db, shippingMethodId),
    readSettings(db),
    findVariants(
      db,
      items.map(({ variantId }) => variantId),
    ),
  ])
  const errors = items.flatMap(({ variantId }, index) =>
    variants.has(variantId) ? [] : [`items.${index}.variantId`],
  )
  // An email that no customer has is a new guest's
  const customerEmail = known ? known.email : email
  const canOrder = known ? known.isActive : customerEmail !== undefined
  if (!canOrder) errors.push(email === undefined ? 'customerId' : 'email')
  if (!isPaymentActive(values.paymentMethod, shop)) {
    errors.push('paymentMethod')
  }
  if (customerEmail === undefined || !method || errors.length) {
    return invalidFields(c, [
      ...errors,
      ...(method ? [] : ['shippingMethodId']),
    ])
  }
  const missing = items.flatMap(({ variantId, quantity }, index) =>
    variants.get(variantId)!.stock < quantity
      ? [`items.${index}.quantity`]
      : [],
  )
  if (missing.length) return fail(c, 'out_of_stock', missing)

  const itemsTotal = sum(
    items.map((item) => variants.get(item.variantId)!.price * item.quantity),
  )
  const { discount, refusal } =
    discountCode === null
      ? {}
      : await findDiscountFor(db, discountCode, {
          customerId: known?.id,
          itemsTotal,
        })
  if (refusal) return refuseDiscount(c, refusal)
  const discountTotal = discount ? discountOn(itemsTotal, discount) : 0
  // Free from the price of the items, so a code never adds a shipping price
  const shippingPrice = shippingPriceOf(method, itemsTotal)
  const paymentFee = feeOf(values.paymentMethod, shop)
  const total = itemsTotal + shippingPrice + paymentFee - discountTotal

  const customerStatements = [
    ...(known
      ? []
      : [
          db
            .insert(customers)
            .values({
              email: customerEmail,
              firstName: values.firstName,
              lastName: values.lastName,
              phone: values.phone,
            })
            // Another order of the same guest may have just added it
            .onConflictDoNothing({ target: customers.email }),
        ]),
    ...(marketingConsent
      ? [
          db
            .update(customers)
            .set({ marketingConsentAt: new Date().toISOString() })
            .where(
              and(
                eq(customers.email, customerEmail),
                isNull(customers.marketingConsentAt),
              ),
            ),
        ]
      : []),
  ]
  try {
    const results = (await db.batch([
      ...customerStatements,
      db
        .insert(orders)
        .values({
          ...values,
          customerId:
            known?.id ??
            sql`(SELECT id FROM customers WHERE email = ${customerEmail})`,
          email: customerEmail,
          shippingMethodId,
          shippingNames: method.names,
          currency: shop.currency,
          vatRate: shop.vatRate,
          returnDays: shop.returnDays,
          itemsTotal,
          shippingPrice,
          paymentFee,
          total,
          ...(discount && {
            discountId: discount.id,
            discountCode: discount.code,
            discountType: discount.type,
            discountValue: discount.value,
            discountTotal,
          }),
          search: toSearch(
            `${values.firstName} ${values.lastName} ${customerEmail}`,
          ),
        })
        .returning({ id: orders.id }),
      // The ids only go up, so the largest is the one just added
      insertItems(db, sql`(SELECT max(id) FROM orders)`, items, variants),
      insertEvent(db, sql`(SELECT max(id) FROM orders)`, {
        type: 'created',
        user: c.get('user'),
        details: { amount: total },
      }),
      ...takeStock(db, items),
      ...(discount ? [addUse(db, discount.id)] : []),
    ] as unknown as [Statement])) as Array<unknown>
    const [{ id }] = results[customerStatements.length] as [{ id: number }]
    return c.json({ order: await orderDetails(db, id) }, 201)
  } catch (error) {
    if (isOutOfStock(error)) return fail(c, 'out_of_stock')
    const reason = refusalOf(error)
    if (reason) return refuseDiscount(c, reason)
    throw error
  }
})

// Of an order that is still new, everything. Later, only the note.
ordersRoutes.patch(
  '/:id',
  requirePermission(PERMISSIONS.EDIT_ORDER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, updateOrderBody)
    if (body.response) return body.response
    const { version, ...data } = body.data
    const { items, shippingMethodId, ...values } = data

    const db = getDb(c.env.DB)
    const found = await readOrder(db, id)
    if (!found) return notFound(c)
    const { order, items: current } = found
    if (isStale(order, version)) return fail(c, 'order_changed')
    if (
      order.status !== 'new' &&
      Object.keys(data).some((key) => key !== 'note')
    ) {
      return fail(c, 'order_locked')
    }

    // Nothing to change, and nothing for the history
    if (!Object.keys(data).length) {
      return c.json({ order: await orderDetails(db, id) })
    }

    const added = (items ?? []).flatMap(({ variantId, quantity }) =>
      variantId === undefined ? [] : [{ variantId, quantity }],
    )
    const isNewMethod =
      shippingMethodId !== undefined &&
      shippingMethodId !== order.shippingMethodId
    const methodId = shippingMethodId ?? order.shippingMethodId
    const [method, shop, variants] = await Promise.all([
      methodId === null || (!items && !isNewMethod)
        ? null
        : findShippingMethod(db, methodId),
      readSettings(db),
      findVariants(
        db,
        added.map(({ variantId }) => variantId),
      ),
    ])

    const own = new Map(current.map((item) => [item.id, item]))
    const ownVariants = new Set(current.map(({ variantId }) => variantId))
    const errors = (items ?? []).flatMap((item, index) => {
      if (item.id !== undefined) {
        return own.has(item.id) ? [] : [`items.${index}.id`]
      }
      // A variant that the order has is changed by the id of its item
      return variants.has(item.variantId!) && !ownVariants.has(item.variantId!)
        ? []
        : [`items.${index}.variantId`]
    })
    if (isNewMethod && !method) errors.push('shippingMethodId')
    const isNewPayment =
      values.paymentMethod !== undefined &&
      values.paymentMethod !== order.paymentMethod
    if (isNewPayment && !isPaymentActive(values.paymentMethod!, shop)) {
      errors.push('paymentMethod')
    }
    if (errors.length) return invalidFields(c, errors)

    const kept = new Map(
      (items ?? []).flatMap((item) =>
        item.id === undefined ? [] : [[item.id, item.quantity] as const],
      ),
    )
    const itemsTotal = items
      ? sum([
          ...[...kept].map(
            ([itemId, quantity]) => own.get(itemId)!.price * quantity,
          ),
          ...added.map(
            (item) => variants.get(item.variantId)!.price * item.quantity,
          ),
        ])
      : order.itemsTotal
    // A method that was deleted or turned off keeps its price
    const shippingPrice = method
      ? shippingPriceOf(method, itemsTotal)
      : order.shippingPrice
    const paymentFee = isNewPayment
      ? feeOf(values.paymentMethod!, shop)
      : order.paymentFee

    // On the terms it was ordered with, whatever the discount is now
    const discountTotal =
      order.discountType !== null && order.discountValue !== null
        ? discountOn(itemsTotal, {
            type: order.discountType,
            value: order.discountValue,
          })
        : 0

    const guard = unchanged(order)
    const quantities = JSON.stringify(
      [...kept].map(([itemId, quantity]) => ({ id: itemId, quantity })),
    )
    try {
      const changed = await changeOrder(
        db,
        order,
        {
          ...values,
          ...(isNewMethod && method
            ? { shippingMethodId, shippingNames: method.names }
            : {}),
          itemsTotal,
          shippingPrice,
          paymentFee,
          discountTotal,
          total: itemsTotal + shippingPrice + paymentFee - discountTotal,
          search: toSearch(
            `${values.firstName ?? order.firstName} ${values.lastName ?? order.lastName} ${order.email}`,
          ),
        },
        {
          type: 'edited',
          user: c.get('user'),
          details: { fields: Object.keys(data) },
        },
        items
          ? [
              ...takeStock(
                db,
                [
                  ...added,
                  // Only the difference
                  ...current.map((item) => ({
                    variantId: item.variantId,
                    quantity: (kept.get(item.id) ?? 0) - item.quantity,
                  })),
                ],
                guard,
              ),
              db
                .delete(orderItems)
                .where(
                  and(
                    eq(orderItems.orderId, id),
                    sql`${orderItems.id} NOT IN (SELECT value ->> 'id' FROM json_each(${quantities}))`,
                    guard,
                  ),
                ),
              db
                .update(orderItems)
                .set({
                  quantity: sql`(SELECT value ->> 'quantity' FROM json_each(${quantities}) WHERE value ->> 'id' = ${orderItems.id})`,
                })
                .where(and(eq(orderItems.orderId, id), guard)),
              insertItems(db, id, added, variants, guard),
            ]
          : [],
      )
      if (!changed) return fail(c, 'order_changed')
    } catch (error) {
      if (!isOutOfStock(error)) throw error
      return fail(
        c,
        'out_of_stock',
        (items ?? []).flatMap((item, index) => {
          const stock =
            item.variantId === undefined
              ? undefined
              : variants.get(item.variantId)?.stock
          return stock !== undefined && stock < item.quantity
            ? [`items.${index}.quantity`]
            : []
        }),
      )
    }
    return c.json({ order: await orderDetails(db, id) })
  },
)

const putBack = (items: Array<OrderItemRow>) =>
  items.map(({ variantId, quantity, returnedQuantity }) => ({
    variantId,
    quantity: returnedQuantity - quantity,
  }))

ordersRoutes.post(
  '/:id/status',
  requirePermission(PERMISSIONS.EDIT_ORDER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, statusBody)
    if (body.response) return body.response
    const { status } = body.data
    // Only for the type: no order goes back to new, and a return has a route
    // of its own
    if (
      status === 'new' ||
      status === 'returned' ||
      status === 'partially_returned'
    ) {
      return fail(c, 'status_not_allowed')
    }

    const db = getDb(c.env.DB)
    const found = await readOrder(db, id)
    if (!found) return notFound(c)
    const { order, items } = found
    if (isStale(order, body.data.version)) return fail(c, 'order_changed')
    if (!NEXT_STATUSES[order.status].includes(status)) {
      return fail(c, 'status_not_allowed')
    }

    const now = new Date().toISOString()
    const changed = await changeOrder(
      db,
      order,
      {
        status,
        ...(status === 'processing' && { processedAt: now }),
        ...(status === 'packed' && { packedAt: now }),
        ...(status === 'shipped' && { shippedAt: now }),
        ...(status === 'delivered' && { deliveredAt: now }),
        ...(status === 'cancelled' && { cancelledAt: now }),
      },
      { type: status, user: c.get('user') },
      // The items of a cancelled order go back in stock, and its discount
      // can be used again
      status === 'cancelled'
        ? [
            ...takeStock(db, putBack(items), unchanged(order)),
            ...(order.discountId === null
              ? []
              : [removeUse(db, order.discountId, unchanged(order))]),
          ]
        : [],
    )
    if (!changed) return fail(c, 'order_changed')
    return c.json({ order: await orderDetails(db, id) })
  },
)

// Takes back some pieces or all of them, and puts them in stock. The money
// is given back apart, with /payment.
ordersRoutes.post(
  '/:id/returns',
  requirePermission(PERMISSIONS.EDIT_ORDER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, returnBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    const found = await readOrder(db, id)
    if (!found) return notFound(c)
    const { order, items } = found
    if (isStale(order, body.data.version)) return fail(c, 'order_changed')
    if (!canReturn(order.status)) return fail(c, 'status_not_allowed')
    if (isReturnOver(order)) return fail(c, 'return_expired')

    const own = new Map(items.map((item) => [item.id, item]))
    const errors = body.data.items.flatMap((item, index) => {
      const ordered = own.get(item.id)
      if (!ordered) return [`items.${index}.id`]
      return item.quantity > ordered.quantity - ordered.returnedQuantity
        ? [`items.${index}.quantity`]
        : []
    })
    if (errors.length) return invalidFields(c, errors)

    const returned = body.data.items.map(({ id: itemId, quantity }) => ({
      id: itemId,
      quantity,
      sku: own.get(itemId)!.sku,
      price: own.get(itemId)!.price,
      variantId: own.get(itemId)!.variantId,
    }))
    const keptBefore = sum(
      items.map((item) => item.quantity - item.returnedQuantity),
    )
    const back = new Map(returned.map((item) => [item.id, item.quantity]))
    // Less their share of the discount
    const returnedTotal = returnedTotalOf(
      order,
      items.map((item) => ({
        price: item.price,
        returnedQuantity: item.returnedQuantity + (back.get(item.id) ?? 0),
      })),
    )
    const amount = returnedTotal - order.returnedTotal
    const isWhole = sum(returned.map((item) => item.quantity)) === keptBefore
    const now = new Date().toISOString()
    const guard = unchanged(order)
    const json = JSON.stringify(returned)

    const changed = await changeOrder(
      db,
      order,
      {
        status: isWhole ? 'returned' : 'partially_returned',
        returnedTotal,
        returnedAt: now,
        // A customer who kept some of it has received it
        ...(!isWhole && !order.deliveredAt && { deliveredAt: now }),
      },
      {
        type: 'returned',
        user: c.get('user'),
        details: {
          amount,
          items: returned.map(({ sku, quantity }) => ({ sku, quantity })),
        },
      },
      [
        ...takeStock(
          db,
          returned.map(({ variantId, quantity }) => ({
            variantId,
            quantity: -quantity,
          })),
          guard,
        ),
        db
          .update(orderItems)
          .set({
            returnedQuantity: sql`${orderItems.returnedQuantity} + (SELECT value ->> 'quantity' FROM json_each(${json}) WHERE value ->> 'id' = ${orderItems.id})`,
          })
          .where(
            and(
              eq(orderItems.orderId, id),
              sql`${orderItems.id} IN (SELECT value ->> 'id' FROM json_each(${json}))`,
              guard,
            ),
          ),
      ],
    )
    if (!changed) return fail(c, 'order_changed')
    return c.json({ order: await orderDetails(db, id) })
  },
)

// Records that the customer paid what is due, or got back what is owed. The
// demo moves no real money.
ordersRoutes.post(
  '/:id/payment',
  requirePermission(PERMISSIONS.SETTLE_PAYMENTS),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const body = await readJson(c, paymentBody)
    if (body.response) return body.response

    const db = getDb(c.env.DB)
    const found = await readOrder(db, id)
    if (!found) return notFound(c)
    const { order } = found
    if (isStale(order, body.data.version)) return fail(c, 'order_changed')
    const isPay = body.data.action === 'pay'
    const balance = orderBalance(order)
    if (isPay ? balance <= 0 : balance >= 0) return fail(c, 'nothing_due')

    const now = new Date().toISOString()
    const changed = await changeOrder(
      db,
      order,
      isPay
        ? { paidTotal: order.paidTotal + balance, paidAt: now }
        : { refundedTotal: order.refundedTotal - balance, refundedAt: now },
      {
        type: isPay ? 'paid' : 'refunded',
        user: c.get('user'),
        details: { amount: Math.abs(balance) },
      },
    )
    if (!changed) return fail(c, 'order_changed')
    return c.json({ order: await orderDetails(db, id) })
  },
)

// Only a cancelled order that no money was ever paid for: its payments and
// refunds are in its history, and must stay in the journal of payments
ordersRoutes.delete(
  '/:id',
  requirePermission(PERMISSIONS.DELETE_ORDER),
  async (c) => {
    const id = readId(c.req.param('id'))
    if (!id) return notFound(c)
    const db = getDb(c.env.DB)
    const order = await db.select().from(orders).where(eq(orders.id, id)).get()
    if (!order) return notFound(c)
    if (order.status !== 'cancelled') return fail(c, 'order_not_cancelled')
    if (order.paidTotal > 0) return fail(c, 'has_payments')
    // Not if it was paid or changed in the meantime
    const deleted = await db
      .delete(orders)
      .where(and(eq(orders.id, id), eq(orders.version, order.version)))
      .returning({ id: orders.id })
    return deleted.length ? c.body(null, 204) : fail(c, 'order_changed')
  },
)
