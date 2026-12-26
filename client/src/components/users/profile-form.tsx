import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { avatars } from '../common/avatar'
import { CMInput } from '../common/cm-input'
import { CMAvatarPicker } from '../common/cm-avatar-picker'

type ProfileFormProps = {
  // A demo account keeps its email
  isDemoAccount?: boolean
}

export function ProfileForm({ isDemoAccount = false }: ProfileFormProps) {
  const { t } = useTranslation(['common', 'users'])
  const { avatarLabel } = useLabels()
  const avatarsData = Object.keys(avatars).map((value) => ({
    value,
    label: avatarLabel(value),
  }))

  return (
    <>
      {isDemoAccount && (
        <p className="text-sm text-muted-foreground">
          {t('users:fields.demoEmailLocked')}
        </p>
      )}
      <CMInput
        inputName="email"
        label={t('fields.email')}
        disabled={isDemoAccount}
      />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="firstName" label={t('fields.firstName')} />
        <CMInput inputName="lastName" label={t('fields.lastName')} />
      </div>

      <CMInput inputName="address" label={t('fields.address')} />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="phone" label={t('fields.phone')} />
        <CMAvatarPicker
          inputName="avatar"
          label={t('fields.avatar')}
          data={avatarsData}
        />
      </div>
    </>
  )
}
