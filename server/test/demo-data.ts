import { env } from 'cloudflare:workers'
import { personSearch, toSearch } from '../src/lib/search'
import { seedBrands } from '../seed/brands'
import { seedCategories } from '../seed/categories'
import { seedCustomerAddresses, seedCustomers } from '../seed/customers'
import { seedLanguages } from '../seed/languages'
import {
  seedDiscounts,
  seedOrderEvents,
  seedOrderItems,
  seedOrders,
  toColumns,
} from '../seed/orders'
import { seedProducts } from '../seed/products'
import { seedSettings } from '../seed/settings'
import { seedShippingMethods } from '../seed/shipping-methods'
import { seedUsers } from '../seed/users'

export const seedCategoryTranslations = seedCategories.flatMap((category) =>
  Object.entries(category.translations).map(
    ([language, translation]) => [category.id, language, translation] as const,
  ),
)

export const seedProductTranslations = seedProducts.flatMap((product) =>
  Object.entries(product.translations).map(
    ([language, translation]) => [product.id, language, translation] as const,
  ),
)
export const seedProductSubcategories = seedProducts.flatMap((product) =>
  product.subcategoryIds.map((categoryId) => [product.id, categoryId] as const),
)
export const seedProductVariants = seedProducts.flatMap((product) =>
  product.variants.map((variant, position) => ({
    ...variant,
    product_id: product.id,
    position,
  })),
)

export const seedProductImages = seedProducts.flatMap((product) =>
  product.images.map(({ key, color }, position) => ({
    product_id: product.id,
    key,
    color,
    position,
  })),
)

// Loads the real demo data into the seed_ copies, as `pnpm run db:seed`
// does. The password hash only has to be text here.
export const loadSeedCopies = async () => {
  const insert = (table: string, row: Record<string, unknown>) => {
    const columns = Object.keys(row)
    return env.DB.prepare(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    ).bind(
      ...Object.values(row).map((v) =>
        typeof v === 'boolean' ? Number(v) : v,
      ),
    )
  }
  // Thousands of rows, so each table in one statement
  const insertAll = (table: string, rows: Array<object>) => {
    const all = rows.map(toColumns)
    const columns = Object.keys(all[0])
    return env.DB.prepare(
      `INSERT INTO ${table} (${columns.join(', ')}) SELECT ${columns.map((name) => `value ->> '${name}'`).join(', ')} FROM json_each(?)`,
    ).bind(JSON.stringify(all))
  }
  await env.DB.batch([
    insertAll('seed_customers', seedCustomers),
    insertAll('seed_customer_addresses', seedCustomerAddresses),
    insertAll('seed_discounts', seedDiscounts),
    insertAll('seed_orders', seedOrders),
    insertAll('seed_order_items', seedOrderItems),
    insertAll('seed_order_events', seedOrderEvents),
    insert('seed_settings', {
      id: 1,
      shop_name: seedSettings.shopName,
      email: seedSettings.email,
      phone: seedSettings.phone,
      address: seedSettings.address,
      currency: seedSettings.currency,
      created_at: seedSettings.createdAt,
      updated_at: seedSettings.updatedAt,
      vat_rate: seedSettings.vatRate,
      vat_number: seedSettings.vatNumber,
      cash_on_delivery_active: seedSettings.cashOnDeliveryActive,
      cash_on_delivery_fee: seedSettings.cashOnDeliveryFee,
      bank_transfer_active: seedSettings.bankTransferActive,
      bank_holder: seedSettings.bankHolder,
      iban: seedSettings.iban,
      card_active: seedSettings.cardActive,
      return_days: seedSettings.returnDays,
    }),
    ...seedShippingMethods.flatMap(
      ({
        id,
        price,
        freeFrom,
        isActive,
        position,
        translations,
        ...method
      }) => [
        insert('seed_shipping_methods', {
          id,
          price,
          free_from: freeFrom,
          is_active: isActive,
          position,
          created_at: method.createdAt,
          updated_at: method.updatedAt,
        }),
        ...Object.entries(translations).map(([language, translation]) =>
          insert('seed_shipping_method_translations', {
            method_id: id,
            language,
            ...translation,
          }),
        ),
      ],
    ),
    ...seedUsers.map((user) =>
      insert('seed_users', {
        id: user.id,
        email: user.email,
        password_hash: 'pbkdf2_sha256$100000$c2FsdA==$aGFzaA==',
        first_name: user.firstName,
        last_name: user.lastName,
        search: personSearch(user),
        address: user.address,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        is_active: user.isActive,
        is_default: user.isDefault,
        created_at: user.createdAt,
        updated_at: user.updatedAt,
      }),
    ),
    ...seedBrands.map((brand) =>
      insert('seed_brands', {
        id: brand.id,
        name: brand.name,
        url: brand.url,
        description: brand.description,
        created_at: brand.createdAt,
        updated_at: brand.updatedAt,
      }),
    ),
    ...seedLanguages.map((language) =>
      insert('seed_languages', {
        code: language.code,
        name: language.name,
        is_default: language.isDefault,
        is_active: language.isActive,
        position: language.position,
        created_at: language.createdAt,
        updated_at: language.updatedAt,
      }),
    ),
    ...seedCategories.map((category) =>
      insert('seed_categories', {
        id: category.id,
        parent_id: category.parentId,
        position: category.position,
        created_at: category.createdAt,
        updated_at: category.updatedAt,
      }),
    ),
    ...seedCategoryTranslations.map(([categoryId, language, translation]) =>
      insert('seed_category_translations', {
        category_id: categoryId,
        language,
        name: translation.name,
        description: translation.description,
        search: toSearch(translation.name),
      }),
    ),
    ...seedProducts.map((product) =>
      insert('seed_products', {
        id: product.id,
        category_id: product.categoryId,
        brand_id: product.brandId,
        audience: product.audience,
        price: product.price,
        is_active: product.isActive,
        created_at: product.createdAt,
        updated_at: product.updatedAt,
      }),
    ),
    ...seedProductTranslations.map(([productId, language, translation]) =>
      insert('seed_product_translations', {
        product_id: productId,
        language,
        name: translation.name,
        description: translation.description,
        search: toSearch(translation.name),
      }),
    ),
    ...seedProductSubcategories.map(([productId, categoryId]) =>
      insert('seed_product_subcategories', {
        product_id: productId,
        category_id: categoryId,
      }),
    ),
    ...seedProductVariants.map((variant) =>
      insert('seed_product_variants', variant),
    ),
    ...seedProductImages.map((image) => insert('seed_product_images', image)),
  ])
}
