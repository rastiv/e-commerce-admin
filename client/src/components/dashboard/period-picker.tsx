import { useState } from 'react'
import { CalendarRange } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { firstDay } from '@/lib/sales-period'
import { cn, parseISODate, toISODate } from '@/lib/utils'
import { toggleChipClassName } from '../common/toggle-chip'
import { Calendar } from '../ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import type { CustomPeriod } from '@/lib/sales-period'

type PeriodPickerProps = {
  value: CustomPeriod | null
  onChange: (value: CustomPeriod) => void
}

// A period of any two days, chosen with two clicks in one calendar, in either
// order. The same day twice is a period of one day.
export function PeriodPicker({ value, onChange }: PeriodPickerProps) {
  const { t } = useTranslation('dashboard')
  const [open, setOpen] = useState(false)
  // The first of the two days, while the second one is awaited
  const [start, setStart] = useState<Date>()
  const today = new Date()

  const choose = (day: Date) => {
    if (!start) {
      setStart(day)
      return
    }
    const [from, to] = start <= day ? [start, day] : [day, start]
    onChange({ from: toISODate(from), to: toISODate(to) })
    setOpen(false)
    setStart(undefined)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setStart(undefined)
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            className={cn(
              toggleChipClassName,
              value && 'border-brand bg-brand/10',
            )}
          />
        }
      >
        <CalendarRange aria-hidden className="size-4 opacity-60" />
        {t('periods.custom')}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <p
          aria-live="polite"
          className="text-muted-foreground border-b px-4 py-2.5 text-sm"
        >
          {t(start ? 'chooseEnd' : 'chooseStart')}
        </p>
        <Calendar
          mode="range"
          captionLayout="dropdown"
          startMonth={firstDay(today)}
          endMonth={today}
          defaultMonth={value ? parseISODate(value.to) : today}
          disabled={{ before: firstDay(today), after: today }}
          selected={
            start
              ? { from: start, to: undefined }
              : value
                ? { from: parseISODate(value.from), to: parseISODate(value.to) }
                : undefined
          }
          onSelect={(_, day) => choose(day)}
        />
      </PopoverContent>
    </Popover>
  )
}
