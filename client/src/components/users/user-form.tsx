import { useId } from 'react'
import { useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ROLES, permissionsFor } from '@/lib/roles'
import { useLabels } from '@/hooks/use-labels'
import { avatars } from '../common/avatar'
import { CMInput } from '../common/cm-input'
import { CMSelect } from '../common/cm-select'
import { CMAvatarPicker } from '../common/cm-avatar-picker'
import { CMSwitchBox } from '../common/cm-switch-box'
import { Badge } from '../ui/badge'
import type { UserForm } from '@/types/user'

type UserFormProps = {
  isEditMode?: boolean
  userIsActive: boolean
  // A demo account keeps its email, role and status
  isDemoAccount?: boolean
  // The signed-in user keeps their own role and status
  isOwnAccount?: boolean
}

export function UserForm({
  isEditMode = false,
  userIsActive,
  isDemoAccount = false,
  isOwnAccount = false,
}: UserFormProps) {
  const { t } = useTranslation(['users', 'common'])
  const { roleLabel, permissionLabel, avatarLabel } = useLabels()

  const rolesData = Object.values(ROLES).map((value) => ({
    value,
    label: roleLabel(value),
  }))
  const avatarsData = Object.keys(avatars).map((value) => ({
    value,
    label: avatarLabel(value),
  }))

  // Shown, not edited: the API derives the permissions from the role
  const role = useWatch<UserForm, 'role'>({ name: 'role' })
  const rolePermissions = permissionsFor(role)
  const permissionsId = useId()

  // The API refuses these changes too (server/src/routes/users.ts)
  const lockRoleAndStatus = isDemoAccount || isOwnAccount

  return (
    <>
      {lockRoleAndStatus && (
        <p className="text-sm text-muted-foreground">
          {isDemoAccount
            ? t('fields.demoAccountLocked')
            : t('fields.ownAccountLocked')}
        </p>
      )}

      <CMInput
        inputName="email"
        label={t('common:fields.email')}
        disabled={isDemoAccount}
      />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="firstName" label={t('common:fields.firstName')} />
        <CMInput inputName="lastName" label={t('common:fields.lastName')} />
      </div>

      <CMInput inputName="address" label={t('common:fields.address')} />

      <CMInput inputName="phone" label={t('common:fields.phone')} />

      {!isEditMode && (
        <div className="flex items-start gap-3 sm:gap-6">
          <CMInput
            inputName="password"
            label={t('common:fields.newPassword')}
            type="password"
          />
          <CMInput
            inputName="confirmPassword"
            label={t('common:fields.confirmPassword')}
            type="password"
          />
        </div>
      )}

      <div className="flex items-start gap-3 sm:gap-6">
        <CMSelect
          inputName="role"
          label={t('fields.role')}
          placeholder={t('fields.selectRole')}
          data={rolesData}
          disabled={lockRoleAndStatus}
        />
        <CMAvatarPicker
          inputName="avatar"
          label={t('common:fields.avatar')}
          data={avatarsData}
        />
      </div>

      <div className="flex flex-col gap-1.25">
        <h4 id={permissionsId} className="text-base font-medium">
          {t('fields.permissions')}
        </h4>
        <p className="text-sm text-muted-foreground">
          {rolePermissions.length
            ? t('fields.permissionsFromRole')
            : t('fields.permissionsNoRole')}
        </p>
        {rolePermissions.length > 0 && (
          <ul aria-labelledby={permissionsId} className="flex flex-wrap gap-1">
            {rolePermissions.map((permission) => (
              <li key={permission}>
                <Badge variant="secondary" className="text-sm font-normal">
                  {permissionLabel(permission)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CMSwitchBox
        inputName="isActive"
        label={t('fields.status')}
        description={
          userIsActive ? t('fields.switchOff') : t('fields.switchOn')
        }
        className="mb-1"
        disabled={lockRoleAndStatus}
      />
    </>
  )
}
