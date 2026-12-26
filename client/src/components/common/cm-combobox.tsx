import { useFormContext } from 'react-hook-form'
import { Check, ChevronsUpDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { Button } from '../ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '../ui/command'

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
  textSearch?: string
  textNotFound?: string
}

export function CMCombobox({
  inputName,
  label,
  data,
  className,
  disabled = false,
  placeholder,
  textSearch,
  textNotFound,
}: CMComboboxProps) {
  const { t } = useTranslation()
  const form = useFormContext()

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => (
        <FormItem className={cn('flex flex-col w-full', className)}>
          <FormLabel className="text-base">{label}</FormLabel>
          <Popover>
            <FormControl>
              <PopoverTrigger
                disabled={disabled}
                render={
                  <Button
                    variant="outline"
                    role="combobox"
                    className={cn(
                      'w-[200px] justify-between',
                      !field.value && 'text-muted-foreground text-sm',
                    )}
                  />
                }
              >
                {field.value
                  ? data.find((item) => item.value === field.value)?.label
                  : (placeholder ?? t('form.select'))}
                <ChevronsUpDown className="opacity-50" />
              </PopoverTrigger>
            </FormControl>
            <PopoverContent className="w-[200px] p-0">
              <Command>
                <CommandInput
                  placeholder={textSearch ?? t('form.search')}
                  className="h-9"
                />
                <CommandList>
                  <CommandEmpty>
                    {textNotFound ?? t('form.notFound')}
                  </CommandEmpty>
                  <CommandGroup>
                    {data.map((item) => (
                      <CommandItem
                        key={`${inputName}-${item.value}`}
                        value={item.value}
                        keywords={[item.label]}
                        onSelect={(currentValue) => {
                          form.setValue(
                            inputName,
                            currentValue === field.value ? '' : item.value,
                            { shouldDirty: true },
                          )
                        }}
                        disabled={disabled || item.disabled}
                      >
                        {item.label}
                        <Check
                          className={cn(
                            'ml-auto',
                            item.value === field.value
                              ? 'opacity-100'
                              : 'opacity-0',
                          )}
                        />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
