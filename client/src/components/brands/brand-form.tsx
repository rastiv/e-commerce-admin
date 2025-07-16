import { CMInput } from '../common/cm-input'
import { CMTextarea } from '../common/cm-textarea'

export function BrandForm() {
  return (
    <>
      <CMInput inputName="name" label="Brand name" />
      <CMInput inputName="url" label="URL" />
      <CMTextarea inputName="description" label="Description" maxLength={150} />
    </>
  )
}
