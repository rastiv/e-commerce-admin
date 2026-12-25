import { useTranslation } from 'react-i18next'
import type enCommon from '@/locales/en/common.json'
import type enUsers from '@/locales/en/users.json'

type RoleKey = `roles.${keyof typeof enUsers.roles}`
type PermissionKey = `permissions.${keyof typeof enUsers.permissions}`
type AvatarKey = `avatars.${keyof typeof enCommon.avatars}`

// Roles, permissions and avatars are stored as ids, such as 'view_users',
// and shown by their translated label. The ids come from the data, so the
// keys are cast; i18n.test.ts checks that every id has a label. An unknown
// id is shown as it is.
export function useLabels() {
  const { t } = useTranslation(['users', 'common'])

  return {
    roleLabel: (role: string) =>
      t(`roles.${role}` as RoleKey, { defaultValue: role }),
    permissionLabel: (permission: string) =>
      t(`permissions.${permission}` as PermissionKey, {
        defaultValue: permission,
      }),
    avatarLabel: (avatar: string) =>
      t(`common:avatars.${avatar}` as `common:${AvatarKey}`, {
        defaultValue: avatar,
      }),
  }
}
