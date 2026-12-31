import { useState } from 'react'
import { CalendarIcon, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormat } from '@/hooks/use-format'
import { cn, parseISODate, toISODate } from '@/lib/utils'
import { Button } from '../ui/button'
import { Calendar } from '../ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import type { Matcher } from 'react-day-picker'

type DateFilterProps = {
  label: string
  // A day as 'YYYY-MM-DD'
  value: string | undefined
  onChange: (value: string | undefined) => void
  // The days that cannot be chosen
  disabled?: Matcher | Array<Matcher>
  // The last month to choose from. Without it the calendar ends with this year.
  endMonth?: Date
  // The month to open on while no day is chosen, or this one
  openOn?: Date
}

// A filter by a day, which a calendar opens for
export function DateFilter({
  label,
  value,
  onChange,
  disabled,
  endMonth,
  openOn,
}: DateFilterProps) {
  const { t } = useTranslation()
  const { formatISODate } = useFormat()
  const [open, setOpen] = useState(false)
  const selected = value ? parseISODate(value) : undefined

  return (
    <div className="relative">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              aria-label={value && `${label}: ${formatISODate(value)}`}
              className={cn(
                'w-full justify-start gap-2 px-3 font-normal',
                !value && 'text-muted-foreground',
              )}
            />
          }
        >
          {value ? (
            // Two of these fit on a line of a phone without the icon
            <span className="truncate">{formatISODate(value)}</span>
          ) : (
            <>
              <CalendarIcon className="opacity-50" />
              {label}
            </>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0">
          <Calendar
            mode="single"
            required
            defaultMonth={selected ?? openOn}
            endMonth={endMonth}
            selected={selected}
            onSelect={(day) => {
              onChange(toISODate(day))
              setOpen(false)
            }}
            captionLayout="dropdown"
            disabled={disabled}
          />
        </PopoverContent>
      </Popover>
      {value && (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md outline-none focus-visible:ring-[3px]"
        >
          <X className="size-4" />
          <span className="sr-only">{t('table.clearFilter', { label })}</span>
        </button>
      )}
    </div>
  )
}
