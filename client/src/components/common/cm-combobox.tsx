import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  createComboboxItems,
} from '../ui/combobox'

type DataObject = {
  value: string
  label: string
  disabled?: boolean
}

type CMComboboxProps = {
  inputName: string
  label: string
  data: Array<DataObject>
  className?: string
  disabled?: boolean
  placeholder?: string
  textNotFound?: string
}

// A form field to type in and pick one of the options, such as a country.
// The form keeps the option's value, and the field shows its label.
export function CMCombobox({
  inputName,
  label,
  data,
  className,
  disabled = false,
  placeholder,
  textNotFound,
}: CMComboboxProps) {
  const { t, i18n } = useTranslation()
  const form = useFormContext()
  // Filtered by the label, and selected by the value
  const items = createComboboxItems(data, {
    getValue: (item) => item.value,
    getLabel: (item) => item.label,
  })

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => (
        <FormItem className={cn('flex flex-col w-full', className)}>
          <FormLabel className="text-base">{label}</FormLabel>
          <Combobox
            items={items}
            name={field.name}
            // The form keeps '' for no choice, Base UI null
            value={(field.value as string) || null}
            onValueChange={(value) => field.onChange(value ?? '')}
            disabled={disabled}
            // Compares accents and case as the active language does
            locale={i18n.resolvedLanguage}
            autoHighlight
          >
            <FormControl>
              <ComboboxInput
                ref={field.ref}
                onBlur={field.onBlur}
                placeholder={placeholder ?? t('form.select')}
                triggerLabel={t('a11y.showOptions')}
              />
            </FormControl>
            <ComboboxContent>
              <ComboboxEmpty>
                {textNotFound ?? t('form.notFound')}
              </ComboboxEmpty>
              <ComboboxList>
                {(item: DataObject) => (
                  <ComboboxItem
                    key={item.value}
                    value={item.value}
                    disabled={item.disabled}
                  >
                    {item.label}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
