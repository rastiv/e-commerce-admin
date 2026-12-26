// read the docs https://daypicker.dev/
import { useFormContext } from 'react-hook-form'
import { CalendarIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { useFormat } from '@/hooks/use-format'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { Button } from '../ui/button'
import { Calendar } from '../ui/calendar'
import type { DayPicker } from 'react-day-picker'

type CMDatePickerProps = React.ComponentProps<typeof DayPicker> & {
  inputName: string
  label: string
  className?: string
  placeholder?: string
}

export function CMDatePicker({
  inputName,
  label,
  className,
  placeholder,
  ...props
}: CMDatePickerProps) {
  const { t } = useTranslation()
  const { formatDate } = useFormat()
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
                render={
                  <Button
                    variant="outline"
                    className={cn(
                      'w-[240px] pl-3 text-left font-normal',
                      !field.value && 'text-muted-foreground',
                    )}
                  />
                }
              >
                {field.value ? (
                  formatDate(field.value)
                ) : (
                  <span>{placeholder ?? t('form.pickDate')}</span>
                )}
                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
              </PopoverTrigger>
            </FormControl>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                // Opens on the month of the chosen date. A controlled month
                // without onMonthChange would lock the arrows and dropdowns.
                defaultMonth={field.value}
                selected={field.value}
                onSelect={field.onChange}
                captionLayout="dropdown"
                {...props}
              />
            </PopoverContent>
          </Popover>
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
