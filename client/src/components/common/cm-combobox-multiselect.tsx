import { useFormContext } from 'react-hook-form'
import { Check, ChevronsUpDown, X } from 'lucide-react'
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

type CMComboboxMultiselectProps = {
  inputName: string
  label: string
  data: Array<DataObject>
  className?: string
  disabled?: boolean
  placeholder?: string
  textSearch?: string
  textNotFound?: string
}

export function CMComboboxMultiselect({
  inputName,
  label,
  data,
  className,
  disabled = false,
  placeholder,
  textSearch,
  textNotFound,
}: CMComboboxMultiselectProps) {
  const { t } = useTranslation()
  const form = useFormContext()

  const handleRemoveItem = (
    e: React.MouseEvent<Element>,
    itemValue: string,
  ) => {
    e.stopPropagation()
    form.setValue(
      inputName,
      form.getValues(inputName).filter((v: string) => v !== itemValue),
      { shouldDirty: true },
    )
  }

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
                nativeButton={false}
                render={
                  <div className="flex flex-row items-center justify-between rounded-lg border p-1 pl-1.5 gap-2" />
                }
              >
                <div className="flex flex-wrap gap-1">
                  {data
                    .filter((item) =>
                      form.getValues(inputName).includes(item.value),
                    )
                    .map((item) => (
                      <span
                        key={`${inputName}-${item.value}`}
                        className={`
                            flex gap-1 text-nowrap items-center rounded-sm px-2 pt-0.5 pb-1 text-sm 
                            bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300`}
                      >
                        {item.label}
                        <X
                          className="h-3.5 w-3.5 cursor-pointer -mr-1 -mb-0.5"
                          onClick={(e) => handleRemoveItem(e, item.value)}
                        />
                      </span>
                    ))}
                  {!field.value.length && (
                    <span className="text-sm text-muted-foreground ml-2">
                      {placeholder ?? t('form.select')}
                    </span>
                  )}
                </div>
                <Button type="button" variant="ghost" size="sm">
                  <ChevronsUpDown className="opacity-50" />
                </Button>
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
                        onSelect={(currentValue) =>
                          form.setValue(
                            inputName,
                            field.value.includes(currentValue)
                              ? field.value.filter(
                                  (v: string) => v !== currentValue,
                                )
                              : [...field.value, currentValue],
                            { shouldDirty: true },
                          )
                        }
                        disabled={disabled || item.disabled}
                      >
                        {item.label}
                        <Check
                          className={cn(
                            'ml-auto',
                            form.getValues(inputName).includes(item.value)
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
