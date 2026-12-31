import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import type { ReactNode } from 'react'

// No filter. Not null, which would show as a placeholder and not as a choice.
const ALL = ''

type FilterSelectProps<TValue extends string | number> = {
  label: string
  value: TValue | undefined
  onChange: (value: TValue | undefined) => void
  options: Array<{ value: TValue; label: string; icon?: ReactNode }>
}

// A filter by one of several values, or by none, which is the first choice
export function FilterSelect<TValue extends string | number>({
  label,
  value,
  onChange,
  options,
}: FilterSelectProps<TValue>) {
  const { t } = useTranslation()
  const id = useId()
  const optionOf = (key: string | null) =>
    options.find((option) => String(option.value) === key)
  const selected = optionOf(String(value ?? ALL))

  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-sm font-medium">
        {label}
      </span>
      <Select
        value={selected ? String(selected.value) : ALL}
        onValueChange={(key) => onChange(optionOf(key)?.value)}
      >
        <SelectTrigger
          aria-labelledby={id}
          // Two of these fit on a line of the panel with their choices whole
          className="w-full gap-1 pr-1.5 pl-2.5"
        >
          <SelectValue className="min-w-0 gap-1.5">
            {selected ? (
              <>
                {selected.icon}
                <span className="truncate" title={selected.label}>
                  {selected.label}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">{t('table.all')}</span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t('table.all')}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={String(option.value)}>
              {option.icon}
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
