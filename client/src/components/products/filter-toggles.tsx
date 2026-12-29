import { useId } from 'react'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import type { ReactNode } from 'react'

type FilterTogglesProps<TValue extends string> = {
  label: string
  value: TValue | undefined
  onChange: (value: TValue | undefined) => void
  options: Array<{ value: TValue; label: string; icon?: ReactNode }>
}

// A filter by one of a few fixed values, all in sight. Pressing the chosen
// one again removes the filter.
export function FilterToggles<TValue extends string>({
  label,
  value,
  onChange,
  options,
}: FilterTogglesProps<TValue>) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-sm font-medium">
        {label}
      </span>
      <ToggleGroup
        aria-labelledby={id}
        value={value ? [value] : []}
        onValueChange={([next]) =>
          onChange(options.find((option) => option.value === next)?.value)
        }
        className="flex flex-wrap gap-2"
      >
        {options.map((option) => (
          <Toggle
            key={option.value}
            value={option.value}
            className="hover:bg-accent focus-visible:border-ring focus-visible:ring-ring/50 data-pressed:border-brand data-pressed:bg-brand/10 flex h-8 items-center gap-2 rounded-md border px-3 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px]"
          >
            {option.icon}
            {option.label}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  )
}
