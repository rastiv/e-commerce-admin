import { PERMISSIONS, ROLES } from '@/lib/roles'
import { capitalize } from '@/lib/utils'
import { avatars } from '../common/avatar'
import { CMInput } from '../common/cm-input'
import { CMSelect } from '../common/cm-select'
import { CMComboboxMultiselect } from '../common/cm-combobox-multiselect'
import { CMAvatarPicker } from '../common/cm-avatar-picker'
import { CMSwitchBox } from '../common/cm-switch-box'
import type { UserForm } from '@/types/user'

const rolesData = Object.values(ROLES).map((value) => ({
  value,
  label: capitalize(value),
}))

const permissionsData = Object.values(PERMISSIONS).map((value) => ({
  value,
  label: capitalize(value.replace('_', ' ')),
}))

const avatarsData = Object.keys(avatars).map((key) => ({
  value: key,
  label: capitalize(key.replace('-', ' '), true),
}))

type UserFormProps = {
  isEditMode?: boolean
  userIsActive: boolean
}

export function UserForm({ isEditMode = false, userIsActive }: UserFormProps) {
  return (
    <>
      <CMInput inputName="email" label="Email" />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="firstName" label="First name" />
        <CMInput inputName="lastName" label="Last name" />
      </div>

      <CMInput inputName="address" label="Address" />

      <CMInput inputName="phone" label="Phone number" />

      {!isEditMode && (
        <div className="flex items-start gap-3 sm:gap-6">
          <CMInput inputName="password" label="New password" type="password" />
          <CMInput
            inputName="confirmPassword"
            label="Confirm password"
            type="password"
          />
        </div>
      )}

      <div className="flex items-start gap-3 sm:gap-6">
        <CMSelect
          inputName="role"
          label="Role"
          placeholder="Select role"
          data={rolesData}
        />
        <CMAvatarPicker inputName="avatar" label="Avatar" data={avatarsData} />
      </div>

      <CMComboboxMultiselect
        inputName="permissions"
        label="Permissions"
        placeholder="Select permissions"
        data={permissionsData}
      />

      <CMSwitchBox
        inputName="isActive"
        label="User status"
        description={
          userIsActive
            ? 'switch off to disable user'
            : 'switch on to enable user'
        }
        className="mb-1"
      />
    </>
  )
}
