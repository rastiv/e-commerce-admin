import { useFormContext } from 'react-hook-form'
import { RemoteCombobox } from '../common/remote-combobox'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import type { ComponentProps } from 'react'
import type { ProductFormType } from '@/schemas/product-form'

type RemoteProps = ComponentProps<typeof RemoteCombobox>

// FormControl gives its child the id and the ARIA attributes, which belong
// to the input
function Control({
  value,
  onChange,
  placeholder,
  optionsQuery,
  selectedQuery,
  hint,
  ...inputProps
}: Omit<RemoteProps, 'inputProps' | 'label'> & RemoteProps['inputProps']) {
  return (
    <RemoteCombobox
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      optionsQuery={optionsQuery}
      selectedQuery={selectedQuery}
      hint={hint}
      inputProps={inputProps}
    />
  )
}

type ProductChoiceFieldProps = {
  name: 'categoryId' | 'brandId'
  label: string
} & Pick<RemoteProps, 'placeholder' | 'optionsQuery' | 'selectedQuery'>

// The main category or the brand of a product, searched on the server
export function ProductChoiceField({
  name,
  label,
  ...remote
}: ProductChoiceFieldProps) {
  const form = useFormContext<ProductFormType>()
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="w-full content-start">
          <FormLabel className="text-base">{label}</FormLabel>
          <FormControl>
            <Control
              {...remote}
              value={field.value ?? undefined}
              onChange={(id) => field.onChange(id ?? null)}
              ref={field.ref}
              onBlur={field.onBlur}
            />
          </FormControl>
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
