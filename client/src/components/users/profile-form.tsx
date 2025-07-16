import { avatars } from '../common/avatar'
import { CMInput } from '../common/cm-input'
import { CMAvatarPicker } from '../common/cm-avatar-picker'
import { capitalize } from '@/lib/utils'

const avatarsData = Object.keys(avatars).map((key) => ({
  value: key,
  label: capitalize(key.replace('-', ' '), true),
}))

export function ProfileForm() {
  return (
    <>
      <CMInput inputName="email" label="Email" />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="firstName" label="First name" />
        <CMInput inputName="lastName" label="Last name" />
      </div>

      <CMInput inputName="address" label="Address" />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="phone" label="Phone number" />
        <CMAvatarPicker inputName="avatar" label="Avatar" data={avatarsData} />
      </div>
    </>
  )
}
