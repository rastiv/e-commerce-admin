import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { CMInput } from '../common/cm-input'
import { CMSelect } from '../common/cm-select'
import { CMSwitchBox } from '../common/cm-switch-box'
import { CMDatePicker } from '../common/cm-date-picker'
import { CMCombobox } from '../common/cm-combobox'

type CustomerFormProps = {
  isEditMode?: boolean
  customerIsActive: boolean
}

export function CustomerForm({
  isEditMode = false,
  customerIsActive,
}: CustomerFormProps) {
  const { t } = useTranslation(['customers', 'common'])
  const { countryOptions, genderLabel } = useLabels()

  return (
    <>
      <CMInput inputName="email" label={t('common:fields.email')} />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="firstName" label={t('common:fields.firstName')} />
        <CMInput inputName="lastName" label={t('common:fields.lastName')} />
      </div>

      <div className="flex items-start gap-3 sm:gap-6">
        <CMCombobox
          inputName="country"
          label={t('fields.country')}
          placeholder={t('fields.selectCountry')}
          data={countryOptions}
        />
        <CMInput inputName="city" label={t('fields.city')} />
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
          inputName="gender"
          label={t('fields.gender')}
          placeholder={t('fields.selectGender')}
          data={['male', 'female'].map((value) => ({
            value,
            label: genderLabel(value),
          }))}
        />
        <CMDatePicker inputName="birthDate" label={t('fields.birthDate')} />
      </div>

      <CMSwitchBox
        inputName="isActive"
        label={t('fields.status')}
        description={
          customerIsActive ? t('fields.switchOff') : t('fields.switchOn')
        }
        className="mb-1"
      />
    </>
  )
}
