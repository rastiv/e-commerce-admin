import { useTranslation } from 'react-i18next'
import { CMInput } from '../common/cm-input'
import { CMTextarea } from '../common/cm-textarea'

export function BrandForm() {
  const { t } = useTranslation('brands')

  return (
    <>
      <CMInput inputName="name" label={t('fields.name')} />
      <CMInput inputName="url" label={t('fields.url')} />
      <CMTextarea
        inputName="description"
        label={t('fields.description')}
        maxLength={150}
      />
    </>
  )
}
