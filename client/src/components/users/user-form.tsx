import { useTranslation } from 'react-i18next'
import { PERMISSIONS, ROLES } from '@/lib/roles'
import { useLabels } from '@/hooks/use-labels'
import { avatars } from '../common/avatar'
import { CMInput } from '../common/cm-input'
import { CMSelect } from '../common/cm-select'
import { CMComboboxMultiselect } from '../common/cm-combobox-multiselect'
import { CMAvatarPicker } from '../common/cm-avatar-picker'
import { CMSwitchBox } from '../common/cm-switch-box'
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
  const permissionsData = Object.values(PERMISSIONS).map((value) => ({
    value,
    label: permissionLabel(value),
  }))
  const avatarsData = Object.keys(avatars).map((value) => ({
    value,
    label: avatarLabel(value),
  }))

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

      <CMComboboxMultiselect
        inputName="permissions"
        label={t('fields.permissions')}
        placeholder={t('fields.selectPermissions')}
        data={permissionsData}
        // Shown for the selected role. The API derives them from the role.
        disabled
      />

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
