import { Hono } from 'hono'
import { alias } from 'drizzle-orm/sqlite-core'
import { and, desc, eq, gte, lt, sql, sum } from 'drizzle-orm'
import { PERMISSIONS, hasPermission } from 'shopdesk-shared/roles'
import { getDb } from '../db'
import {
  SETTINGS_ID,
  customers,
  orderItems,
  orders,
  productTranslations,
  productVariants,
  products,
} from '../db/schema'
import { requirePermission } from '../auth/middleware'
import { salesQuery } from '../dashboard/fields'
import { imageUrl } from '../lib/images'
import { defaultLanguage } from '../lib/translations'
import { readQuery } from '../lib/validation'
import { refundDue } from '../orders/refund-due'
import { isLowStock } from '../products/stock'
import type { AppEnv } from '../types'

// How many products and customers the lists show
const TOP = 5

// Sales are what the customers keep, as on the page of a customer: no
// cancelled and no wholly returned orders, and less what came back of the
// rest.
const isKept = sql`${orders.status} NOT IN ('cancelled', 'returned')`

const asked = alias(productTranslations, 'asked')
const fallback = alias(productTranslations, 'fallback')

// The pieces that were not returned, and the money for them, less their share
// of the order's discount
const pieces = sql`(${orderItems.quantity} - ${orderItems.returnedQuantity})`
const paidForPieces = sql`${pieces} * ${orderItems.price} * (1 - coalesce(1.0 * ${orders.discountTotal} / nullif(${orders.itemsTotal}, 0), 0))`

export const dashboardRoutes = new Hono<AppEnv>()

// The sales of one period: the columns of the chart, and who and what brought
// the most
dashboardRoutes.get(
  '/sales',
  requirePermission(PERMISSIONS.VIEW_DASHBOARD),
  async (c) => {
    const query = readQuery(c, salesQuery)
    if (query.response) return query.response
    const { bounds, lang } = query.data
    // Only in the shop's currency: a sum over several currencies means nothing
    const inPeriod = and(
      gte(orders.createdAt, bounds[0]),
      lt(orders.createdAt, bounds[bounds.length - 1]),
      sql`${orders.currency} = (SELECT currency FROM settings WHERE id = ${SETTINGS_ID})`,
    )

    // Which column an order belongs to: the last bound that is not after it
    const column = sql<number>`(SELECT max(key) FROM json_each(${JSON.stringify(bounds)}) WHERE value <= ${orders.createdAt})`
    const quantity = sum(pieces).mapWith(Number)
    const productSales = sql<number>`CAST(round(sum(${paidForPieces})) AS INTEGER)`
    const keptTotal = sql<number>`sum(${orders.total} - ${orders.returnedTotal})`

    const db = getDb(c.env.DB)
    const [columns, topProducts, topCustomers] = await db.batch([
      db
        .select({
          column: column.as('chart_column'),
          sales: keptTotal.as('sales'),
          orderCount: sql<number>`count(*)`.as('order_count'),
        })
        .from(orders)
        .where(and(inPeriod, isKept))
        .groupBy(sql`chart_column`),
      db
        .select({
          id: products.id,
          name: sql<string>`coalesce(${asked.name}, ${fallback.name})`.as(
            'name',
          ),
          // The main one
          imageKey: sql<
            string | null
          >`(SELECT key FROM product_images AS image WHERE image.product_id = ${products.id} ORDER BY image.position LIMIT 1)`.as(
            'image_key',
          ),
          quantity: quantity.as('pieces'),
          sales: productSales.as('product_sales'),
        })
        .from(orders)
        .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
        // A deleted product is left out, as there is nothing to open
        .innerJoin(
          productVariants,
          eq(productVariants.id, orderItems.variantId),
        )
        .innerJoin(products, eq(products.id, productVariants.productId))
        .leftJoin(
          asked,
          and(
            eq(asked.productId, products.id),
            eq(asked.language, lang ?? defaultLanguage),
          ),
        )
        .leftJoin(
          fallback,
          and(
            eq(fallback.productId, products.id),
            eq(fallback.language, defaultLanguage),
          ),
        )
        .where(and(inPeriod, isKept))
        .groupBy(products.id)
        .having(sql`pieces > 0`)
        .orderBy(sql`pieces DESC`, sql`product_sales DESC`, products.id)
        .limit(TOP),
      db
        .select({
          id: customers.id,
          firstName: customers.firstName,
          lastName: customers.lastName,
          orderCount: sql<number>`count(*)`.as('order_count'),
          sales: keptTotal.as('customer_sales'),
        })
        .from(orders)
        .innerJoin(customers, eq(customers.id, orders.customerId))
        .where(and(inPeriod, isKept))
        .groupBy(customers.id)
        .orderBy(desc(keptTotal), customers.id)
        .limit(TOP),
    ])

    const byColumn = new Map(columns.map((row) => [row.column, row]))
    return c.json({
      // One for each column, also for one without orders
      columns: bounds.slice(0, -1).map((start, index) => ({
        start,
        sales: byColumn.get(index)?.sales ?? 0,
        orderCount: byColumn.get(index)?.orderCount ?? 0,
      })),
      products: topProducts.map(({ imageKey, ...product }) => ({
        ...product,
        imageUrl: imageKey && imageUrl(imageKey),
      })),
      customers: topCustomers,
    })
  },
)

// What waits for someone to do something, whatever the period. Each number is
// the total of the list with the filter of the same name.
dashboardRoutes.get(
  '/tasks',
  requirePermission(PERMISSIONS.VIEW_DASHBOARD),
  async (c) => {
    const db = getDb(c.env.DB)
    const countOf = (condition: ReturnType<typeof sql>) =>
      sql<number>`coalesce(sum(${condition}), 0)`
    const [[waiting], [stocks]] = await db.batch([
      db
        .select({
          new: countOf(sql`${orders.status} = 'new'`).as('new_orders'),
          processing: countOf(sql`${orders.status} = 'processing'`).as(
            'processing_orders',
          ),
          packed: countOf(sql`${orders.status} = 'packed'`).as('packed_orders'),
          refundDue: countOf(refundDue).as('refund_due'),
        })
        .from(orders),
      db.select({ low: countOf(isLowStock).as('low') }).from(products),
    ])
    return c.json({
      orders: waiting,
      // null for a role that may not see the products
      lowStock: hasPermission(c.get('user').role, PERMISSIONS.VIEW_PRODUCTS)
        ? stocks.low
        : null,
    })
  },
)
