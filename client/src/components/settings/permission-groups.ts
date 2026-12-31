import { PERMISSIONS } from '@/lib/roles'
import type { CommonKey } from '@/lib/i18n'
import type { Permission } from '@/lib/roles'

export const ACTIONS = ['view', 'add', 'edit', 'delete'] as const
export type Action = (typeof ACTIONS)[number]

type PermissionGroup = {
  titleKey: CommonKey
  permissions: Partial<Record<Action, Permission>>
}

const P = PERMISSIONS

// The rows of the roles page, in the order of the sidebar
export const PERMISSION_GROUPS: Array<PermissionGroup> = [
  { titleKey: 'nav.home', permissions: { view: P.VIEW_DASHBOARD } },
  {
    titleKey: 'nav.users',
    permissions: {
      view: P.VIEW_USERS,
      add: P.ADD_USER,
      edit: P.EDIT_USER,
      delete: P.DELETE_USER,
    },
  },
  {
    titleKey: 'nav.customers',
    permissions: {
      view: P.VIEW_CUSTOMERS,
      add: P.ADD_CUSTOMER,
      edit: P.EDIT_CUSTOMER,
      delete: P.DELETE_CUSTOMER,
    },
  },
  {
    titleKey: 'nav.brands',
    permissions: {
      view: P.VIEW_BRANDS,
      add: P.ADD_BRAND,
      edit: P.EDIT_BRAND,
      delete: P.DELETE_BRAND,
    },
  },
  {
    titleKey: 'nav.categories',
    permissions: {
      view: P.VIEW_CATEGORIES,
      add: P.ADD_CATEGORY,
      edit: P.EDIT_CATEGORY,
      delete: P.DELETE_CATEGORY,
    },
  },
  {
    titleKey: 'nav.products',
    permissions: {
      view: P.VIEW_PRODUCTS,
      add: P.ADD_PRODUCT,
      edit: P.EDIT_PRODUCT,
      delete: P.DELETE_PRODUCT,
    },
  },
  {
    titleKey: 'nav.orders',
    permissions: {
      view: P.VIEW_ORDERS,
      add: P.ADD_ORDER,
      edit: P.EDIT_ORDER,
      delete: P.DELETE_ORDER,
    },
  },
  {
    titleKey: 'nav.orderPayments',
    permissions: { view: P.VIEW_PAYMENTS, edit: P.SETTLE_PAYMENTS },
  },
  {
    titleKey: 'nav.discounts',
    permissions: {
      view: P.VIEW_DISCOUNTS,
      add: P.ADD_DISCOUNT,
      edit: P.EDIT_DISCOUNT,
      delete: P.DELETE_DISCOUNT,
    },
  },
  {
    titleKey: 'nav.languages',
    permissions: {
      view: P.VIEW_LANGUAGES,
      add: P.ADD_LANGUAGE,
      edit: P.EDIT_LANGUAGE,
      delete: P.DELETE_LANGUAGE,
    },
  },
  {
    titleKey: 'nav.settings',
    permissions: { view: P.VIEW_SETTINGS, edit: P.EDIT_SETTINGS },
  },
]
