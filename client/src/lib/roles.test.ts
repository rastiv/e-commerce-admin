import { describe, expect, it } from 'vitest'
import { PERMISSIONS, ROLES, ROLE_PERMISSIONS } from './roles'

// The role matrix will move to shared code in stage 2 and become the base
// of the server's RBAC. These tests guard the rules it must keep.
const allPermissions = Object.values(PERMISSIONS)

describe('ROLE_PERMISSIONS', () => {
  it('covers every role, and only known roles', () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual(
      Object.values(ROLES).sort(),
    )
  })

  it.each(Object.entries(ROLE_PERMISSIONS))(
    '%s has only known permissions, each once',
    (_role, permissions) => {
      expect(allPermissions).toEqual(expect.arrayContaining(permissions))
      expect(new Set(permissions).size).toBe(permissions.length)
    },
  )

  it('gives the administrator every permission', () => {
    expect([...ROLE_PERMISSIONS[ROLES.ADMINISTRATOR]].sort()).toEqual(
      [...allPermissions].sort(),
    )
  })

  it('lets the guest only view', () => {
    for (const permission of ROLE_PERMISSIONS[ROLES.GUEST]) {
      expect(permission).toMatch(/^view_/)
    }
  })

  // Otherwise a manager could create an administrator, or raise their own role
  it.each([ROLES.MANAGER, ROLES.EMPLOYEE, ROLES.GUEST])(
    '%s cannot add, edit or delete users',
    (role) => {
      expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.ADD_USER)
      expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.EDIT_USER)
      expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.DELETE_USER)
    },
  )
})
