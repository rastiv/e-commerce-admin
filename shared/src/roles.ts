// The roles, the permissions, and which role has which permission. The
// client uses them to show or hide what a user may do, and the API to
// enforce it. Permissions are derived from the role, never stored per user
// or accepted from the client.

export const ROLES = {
  ADMINISTRATOR: 'administrator',
  MANAGER: 'manager',
  MODERATOR: 'moderator',
  ACCOUNTANT: 'accountant',
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]

// The same roles as a tuple, for the database schema: Drizzle's text enum
// and the CHECK constraint in the users table
export const ROLE_IDS = [
  ROLES.ADMINISTRATOR,
  ROLES.MANAGER,
  ROLES.MODERATOR,
  ROLES.ACCOUNTANT,
] as const

export const PERMISSIONS = {
  VIEW_DASHBOARD: 'view_dashboard',
  VIEW_PRODUCTS: 'view_products',
  ADD_PRODUCT: 'add_product',
  EDIT_PRODUCT: 'edit_product',
  DELETE_PRODUCT: 'delete_product',
  VIEW_ORDERS: 'view_orders',
  ADD_ORDER: 'add_order',
  EDIT_ORDER: 'edit_order',
  DELETE_ORDER: 'delete_order',
  // The journal of what was paid and given back, over all the orders
  VIEW_PAYMENTS: 'view_payments',
  // To mark an order as paid, or its money as given back
  SETTLE_PAYMENTS: 'settle_payments',
  VIEW_USERS: 'view_users',
  ADD_USER: 'add_user',
  EDIT_USER: 'edit_user',
  DELETE_USER: 'delete_user',
  VIEW_CUSTOMERS: 'view_customers',
  ADD_CUSTOMER: 'add_customer',
  EDIT_CUSTOMER: 'edit_customer',
  DELETE_CUSTOMER: 'delete_customer',
  VIEW_CATEGORIES: 'view_categories',
  ADD_CATEGORY: 'add_category',
  EDIT_CATEGORY: 'edit_category',
  DELETE_CATEGORY: 'delete_category',
  VIEW_BRANDS: 'view_brands',
  ADD_BRAND: 'add_brand',
  EDIT_BRAND: 'edit_brand',
  DELETE_BRAND: 'delete_brand',
  VIEW_LANGUAGES: 'view_languages',
  ADD_LANGUAGE: 'add_language',
  EDIT_LANGUAGE: 'edit_language',
  DELETE_LANGUAGE: 'delete_language',
  VIEW_DISCOUNTS: 'view_discounts',
  ADD_DISCOUNT: 'add_discount',
  EDIT_DISCOUNT: 'edit_discount',
  DELETE_DISCOUNT: 'delete_discount',
  VIEW_SETTINGS: 'view_settings',
  EDIT_SETTINGS: 'edit_settings',
} as const

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]

// A Record over Role, so adding a role without its permissions is a type
// error
export const ROLE_PERMISSIONS: Record<Role, ReadonlyArray<Permission>> = {
  [ROLES.ADMINISTRATOR]: Object.values(PERMISSIONS),

  [ROLES.MANAGER]: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_PRODUCTS,
    PERMISSIONS.ADD_PRODUCT,
    PERMISSIONS.EDIT_PRODUCT,
    PERMISSIONS.DELETE_PRODUCT,
    PERMISSIONS.VIEW_ORDERS,
    PERMISSIONS.ADD_ORDER,
    PERMISSIONS.EDIT_ORDER,
    PERMISSIONS.DELETE_ORDER,
    PERMISSIONS.VIEW_PAYMENTS,
    PERMISSIONS.SETTLE_PAYMENTS,
    PERMISSIONS.VIEW_USERS,
    PERMISSIONS.VIEW_CUSTOMERS,
    PERMISSIONS.ADD_CUSTOMER,
    PERMISSIONS.EDIT_CUSTOMER,
    PERMISSIONS.DELETE_CUSTOMER,
    PERMISSIONS.VIEW_CATEGORIES,
    PERMISSIONS.VIEW_BRANDS,
    // The product forms need the catalog's languages
    PERMISSIONS.VIEW_LANGUAGES,
    PERMISSIONS.VIEW_DISCOUNTS,
    PERMISSIONS.ADD_DISCOUNT,
    PERMISSIONS.EDIT_DISCOUNT,
    PERMISSIONS.DELETE_DISCOUNT,
    PERMISSIONS.VIEW_SETTINGS,
  ],

  // Takes back the items of an order, but not the money: that is for the
  // accountant, so no one does both alone
  [ROLES.MODERATOR]: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_PRODUCTS,
    PERMISSIONS.ADD_PRODUCT,
    PERMISSIONS.EDIT_PRODUCT,
    PERMISSIONS.DELETE_PRODUCT,
    PERMISSIONS.VIEW_ORDERS,
    PERMISSIONS.ADD_ORDER,
    PERMISSIONS.EDIT_ORDER,
    PERMISSIONS.DELETE_ORDER,
    PERMISSIONS.VIEW_CUSTOMERS,
    // The product forms need these lists
    PERMISSIONS.VIEW_CATEGORIES,
    PERMISSIONS.VIEW_BRANDS,
    PERMISSIONS.VIEW_LANGUAGES,
  ],

  [ROLES.ACCOUNTANT]: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_CUSTOMERS,
    PERMISSIONS.VIEW_ORDERS,
    PERMISSIONS.VIEW_PAYMENTS,
    PERMISSIONS.SETTLE_PAYMENTS,
    // The VAT and the ways to pay
    PERMISSIONS.VIEW_SETTINGS,
  ],
}

export const isRole = (value: string): value is Role =>
  (ROLE_IDS as ReadonlyArray<string>).includes(value)

// For a role that comes in as plain text, such as a form value. An unknown
// role has no permissions.
export const permissionsFor = (role: string): ReadonlyArray<Permission> =>
  isRole(role) ? ROLE_PERMISSIONS[role] : []

export const hasPermission = (role: string, permission: Permission) =>
  permissionsFor(role).includes(permission)
