import { COUNTIRES } from '@/lib/countries'
import { CMInput } from '../common/cm-input'
import { CMSelect } from '../common/cm-select'
import { CMSwitchBox } from '../common/cm-switch-box'
import { CMDatePicker } from '../common/cm-date-picker'
import { CMCombobox } from '../common/cm-combobox'

const countriesData = Object.entries(COUNTIRES).map(([value, label]) => ({
  value,
  label,
}))

type CustomerFormProps = {
  isEditMode?: boolean
  customerIsActive: boolean
}

export function CustomerForm({
  isEditMode = false,
  customerIsActive,
}: CustomerFormProps) {
  return (
    <>
      <CMInput inputName="email" label="Email" />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput inputName="firstName" label="First name" />
        <CMInput inputName="lastName" label="Last name" />
      </div>

      <div className="flex items-start gap-3 sm:gap-6">
        <CMCombobox
          inputName="country"
          label="Country"
          placeholder="Select country"
          data={countriesData}
        />
        <CMInput inputName="city" label="City" />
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
          inputName="gender"
          label="Gender"
          placeholder="Select gender"
          data={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
          ]}
        />
        <CMDatePicker inputName="birthDate" label="Birth date" />
      </div>

      <CMSwitchBox
        inputName="isActive"
        label="Customer status"
        description={
          customerIsActive
            ? 'switch off to disable user'
            : 'switch on to enable user'
        }
        className="mb-1"
      />
    </>
  )
}
