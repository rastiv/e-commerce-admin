import { describe, expect, it } from 'vitest'
import {
  PERMISSIONS,
  ROLES,
  ROLE_IDS,
  ROLE_PERMISSIONS,
  hasPermission,
  isRole,
  permissionsFor,
} from './roles'

// The role matrix is the base of the API's RBAC. These tests guard the
// rules it must keep.
const allPermissions = Object.values(PERMISSIONS)

describe('ROLES', () => {
  it('lists the same roles as a tuple and as an object', () => {
    expect([...ROLE_IDS].sort()).toEqual(Object.values(ROLES).sort())
  })
})

describe('ROLE_PERMISSIONS', () => {
  it('covers every role, and only known roles', () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual(
      Object.values(ROLES).sort(),
    )
  })

  it.each(Object.entries(ROLE_PERMISSIONS))(
    '%s has only known permissions, each once',
    (_role, permissions) => {
      expect(allPermissions).toEqual(expect.arrayContaining([...permissions]))
      expect(new Set(permissions).size).toBe(permissions.length)
    },
  )

  it('gives the administrator every permission', () => {
    expect([...ROLE_PERMISSIONS[ROLES.ADMINISTRATOR]].sort()).toEqual(
      [...allPermissions].sort(),
    )
  })

  it('lets the accountant settle payments, and otherwise only view', () => {
    const others = ROLE_PERMISSIONS[ROLES.ACCOUNTANT].filter(
      (permission) => permission !== PERMISSIONS.SETTLE_PAYMENTS,
    )
    expect(others).toHaveLength(ROLE_PERMISSIONS[ROLES.ACCOUNTANT].length - 1)
    for (const permission of others) expect(permission).toMatch(/^view_/)
  })

  it('keeps the money apart from the returns of the moderator', () => {
    const permissions = ROLE_PERMISSIONS[ROLES.MODERATOR]
    expect(permissions).toContain(PERMISSIONS.EDIT_ORDER)
    expect(permissions).not.toContain(PERMISSIONS.SETTLE_PAYMENTS)
  })

  // The product form lists the brands, the categories and the languages
  it.each(ROLE_IDS)('lets %s read what its product form needs', (role) => {
    const permissions = ROLE_PERMISSIONS[role]
    if (
      !permissions.includes(PERMISSIONS.ADD_PRODUCT) &&
      !permissions.includes(PERMISSIONS.EDIT_PRODUCT)
    ) {
      return
    }
    expect(permissions).toContain(PERMISSIONS.VIEW_BRANDS)
    expect(permissions).toContain(PERMISSIONS.VIEW_CATEGORIES)
    expect(permissions).toContain(PERMISSIONS.VIEW_LANGUAGES)
  })

  // Otherwise a manager could create an administrator, or raise their own role
  it.each([ROLES.MANAGER, ROLES.MODERATOR, ROLES.ACCOUNTANT])(
    '%s cannot add, edit or delete users',
    (role) => {
      expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.ADD_USER)
      expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.EDIT_USER)
      expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.DELETE_USER)
    },
  )
})

describe('role helpers', () => {
  it('recognizes only the four roles', () => {
    for (const role of ROLE_IDS) expect(isRole(role)).toBe(true)
    expect(isRole('superuser')).toBe(false)
    expect(isRole('Administrator')).toBe(false)
  })

  it('gives an unknown role no permissions', () => {
    expect(permissionsFor('superuser')).toEqual([])
    expect(hasPermission('superuser', PERMISSIONS.VIEW_DASHBOARD)).toBe(false)
  })

  it('answers from the role matrix', () => {
    expect(permissionsFor(ROLES.ACCOUNTANT)).toBe(
      ROLE_PERMISSIONS[ROLES.ACCOUNTANT],
    )
    expect(hasPermission(ROLES.MANAGER, PERMISSIONS.VIEW_USERS)).toBe(true)
    expect(hasPermission(ROLES.MANAGER, PERMISSIONS.EDIT_USER)).toBe(false)
  })
})
