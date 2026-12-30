import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { CMInput } from '../common/cm-input'
import { CMSelect } from '../common/cm-select'
import { CMSwitchBox } from '../common/cm-switch-box'
import { CMDatePicker } from '../common/cm-date-picker'
import { CMCombobox } from '../common/cm-combobox'

type CustomerFormProps = {
  customerIsActive: boolean
  // Only for a new customer: later the addresses are changed on the page of
  // the customer
  withAddress?: boolean
}

// A birth date can be from 1900 to today, as the API requires
const FIRST_BIRTH_MONTH = new Date(1900, 0)

export function CustomerForm({
  customerIsActive,
  withAddress = false,
}: CustomerFormProps) {
  const today = new Date()
  const { t } = useTranslation(['customers', 'common'])
  const { countryOptions, genderLabel } = useLabels()

  return (
    <>
      <CMInput inputName="email" label={t('common:fields.email')} />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="firstName" label={t('common:fields.firstName')} />
        <CMInput inputName="lastName" label={t('common:fields.lastName')} />
      </div>

      {withAddress && (
        <>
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
        </>
      )}

      <CMInput inputName="phone" label={t('common:fields.phone')} />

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
        <CMDatePicker
          inputName="birthDate"
          label={t('fields.birthDate')}
          startMonth={FIRST_BIRTH_MONTH}
          endMonth={today}
          disabled={{ before: FIRST_BIRTH_MONTH, after: today }}
        />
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
