import { useFormContext } from 'react-hook-form'
import { ChevronsUpDown } from 'lucide-react'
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
import { Command, CommandItem, CommandList } from '../ui/command'
import { Avatar } from './avatar'

type DataObject = {
  value: string
  label: string
}

type CMAvatarPickerProps = {
  inputName: string
  label: string
  data: Array<DataObject>
  className?: string
  disabled?: boolean
  placeholder?: string
}

export function CMAvatarPicker({
  inputName,
  label,
  data,
  className,
  disabled = false,
  placeholder,
}: CMAvatarPickerProps) {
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
                    role="select"
                    className="justify-between font-normal"
                  />
                }
              >
                {field.value ? (
                  <div className="flex items-center gap-2">
                    <Avatar name={field.value} size="xs" />
                    {data.find((item) => item.value === field.value)?.label}
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {placeholder ?? t('form.selectAvatar')}
                  </span>
                )}
                <ChevronsUpDown className="opacity-50" />
              </PopoverTrigger>
            </FormControl>
            <PopoverContent className="w-[290px] p-0">
              <Command>
                <CommandList className="flex p-2 pb-1">
                  {data.map((item) => (
                    <CommandItem
                      key={`${inputName}_${item.value}`}
                      value={item.value}
                      onSelect={(currentValue) => {
                        form.setValue(
                          inputName,
                          currentValue === field.value ? '' : item.value,
                          { shouldDirty: true },
                        )
                      }}
                      className={cn(
                        'inline-flex rounded-full p-0 mx-1',
                        item.value === field.value
                          ? 'opacity-100 ring-3 ring-neutral-400 '
                          : 'transition-all opacity-80 hover:opacity-100 hover:ring-3 hover:ring-neutral-400',
                      )}
                    >
                      <Avatar name={item.value} size="xl" />
                    </CommandItem>
                  ))}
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
