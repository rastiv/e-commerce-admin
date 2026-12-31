import { and, count, eq, isNull, sql } from 'drizzle-orm'
import { customerAddresses, customers, orders } from '../db/schema'
import { isUniqueViolation } from '../lib/db-errors'
import { personSearch, toSearch } from '../lib/search'
import { customerDetails } from './read'
import type * as z from 'zod'
import type { BatchItem } from 'drizzle-orm/batch'
import type { SQL } from 'drizzle-orm'
import type { Db } from '../db'
import type {
  AddressInput,
  createCustomerBody,
  updateCustomerBody,
} from './fields'

type Statement = BatchItem<'sqlite'>

// Why a customer cannot be saved or deleted. The route turns it into a
// response.
type CustomerRefusal =
  | { error: 'not_found' }
  | { error: 'invalid_request'; fields: Array<string> }
  | { error: 'email_taken' }
  | { error: 'has_orders'; count: number }

const insertAddresses = (
  db: Db,
  customerId: number | SQL,
  addresses: Array<AddressInput>,
): Array<Statement> => {
  if (!addresses.length) return []
  const json = JSON.stringify(
    addresses.map((one) => ({ ...one, citySearch: toSearch(one.city) })),
  )
  return [
    // The columns in the order of the schema, as in products/write.ts
    db
      .insert(customerAddresses)
      .select(
        sql`SELECT value ->> 'id', ${customerId}, value ->> 'firstName', value ->> 'lastName', value ->> 'phone', value ->> 'country', value ->> 'city', value ->> 'postalCode', value ->> 'address', value ->> 'isDefault', value ->> 'citySearch' FROM json_each(${json}) WHERE true`,
      ),
  ]
}

// Adds a registered customer. With the email of a guest, the guest becomes
// one and keeps the orders. A shop must confirm the email before it shows
// those orders to the customer. Gives the id, or why it cannot.
export const createCustomer = async (
  db: Db,
  body: z.output<typeof createCustomerBody>,
): Promise<{ id: number; refusal?: never } | { refusal: CustomerRefusal }> => {
  const { addresses, marketingConsent, ...values } = body
  const taken = { refusal: { error: 'email_taken' } } as const
  // Only an address that is there has an id
  const known = addresses.flatMap(({ id }, index) =>
    id === undefined ? [] : [`addresses.${index}.id`],
  )
  if (known.length) {
    return { refusal: { error: 'invalid_request', fields: known } }
  }

  const existing = await db
    .select()
    .from(customers)
    .where(eq(customers.email, values.email))
    .get()
  // A guest who was deactivated stays so
  if (existing && (existing.registeredAt || !existing.isActive)) {
    return taken
  }

  const now = new Date().toISOString()
  const customer = {
    ...values,
    search: personSearch(values),
    registeredAt: now,
    marketingConsentAt:
      existing?.marketingConsentAt ?? (marketingConsent ? now : null),
  }
  try {
    const results = await db.batch([
      existing
        ? db
            .update(customers)
            .set(customer)
            .where(
              and(
                eq(customers.id, existing.id),
                isNull(customers.registeredAt),
              ),
            )
            .returning({ id: customers.id })
        : db.insert(customers).values(customer).returning({ id: customers.id }),
      ...(insertAddresses(
        db,
        sql`(SELECT id FROM customers WHERE email = ${values.email})`,
        addresses,
      ) as unknown as []),
    ])
    const added = results[0].at(0)
    if (!added) return taken
    return { id: added.id }
  } catch (error) {
    if (
      isUniqueViolation(error, 'customers.email') ||
      // Registered by someone else a moment ago, with a default address
      isUniqueViolation(error, 'customer_addresses.customer_id')
    ) {
      return taken
    }
    throw error
  }
}

// Changes only what is sent. Gives why it cannot, or null once it is done.
export const editCustomer = async (
  db: Db,
  id: number,
  body: z.output<typeof updateCustomerBody>,
): Promise<CustomerRefusal | null> => {
  const { addresses, marketingConsent, ...values } = body
  const current = await customerDetails(db, id)
  if (!current) return { error: 'not_found' }
  if (!Object.keys(body).length) return null

  // A guest's address is only in the orders
  if (addresses?.length && !current.registeredAt) {
    return { error: 'invalid_request', fields: ['addresses'] }
  }
  const own = new Set(current.addresses.map((address) => address.id))
  const unknown = (addresses ?? []).flatMap((address, index) =>
    address.id === undefined || own.has(address.id)
      ? []
      : [`addresses.${index}.id`],
  )
  if (unknown.length) return { error: 'invalid_request', fields: unknown }

  try {
    // .partial() leaves out a missing key, so only sent fields change
    await db.batch([
      db
        .update(customers)
        .set({
          ...values,
          search: personSearch({ ...current, ...values }),
          ...(marketingConsent === false ? { marketingConsentAt: null } : {}),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(customers.id, id)),
      // Nothing points to an address, so the list is written anew. The
      // ones that stay keep their ids.
      ...((addresses
        ? [
            db
              .delete(customerAddresses)
              .where(eq(customerAddresses.customerId, id)),
            ...insertAddresses(db, id, addresses),
          ]
        : []) as unknown as []),
    ])
    return null
  } catch (error) {
    if (!isUniqueViolation(error, 'customers.email')) throw error
    return { error: 'email_taken' }
  }
}

export const deleteCustomer = async (
  db: Db,
  id: number,
): Promise<CustomerRefusal | null> => {
  // The sales stay in the reports: deactivate the customer instead
  const [{ total }] = await db
    .select({ total: count() })
    .from(orders)
    .where(eq(orders.customerId, id))
  if (total > 0) return { error: 'has_orders', count: total }

  const deleted = await db
    .delete(customers)
    .where(eq(customers.id, id))
    .returning({ id: customers.id })
    .get()
  return deleted ? null : { error: 'not_found' }
}
