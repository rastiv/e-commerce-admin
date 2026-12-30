import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMoney } from '@/hooks/use-money'
import { Slider } from '../ui/slider'

// 5.00, as nobody looks for an exact cent
const STEP = 500

// In whole cents, both included
export type AmountRange = { min?: number; max?: number }

type AmountFilterProps = {
  label: string
  value: AmountRange
  // The highest amount there is, where the slider ends
  highest: number
  onChange: (value: AmountRange) => void
}

// A filter by an amount from and to. It applies once a thumb is let go. A
// thumb at its end of the slider sets no limit.
export function AmountFilter({
  label,
  value: { min, max },
  highest,
  onChange,
}: AmountFilterProps) {
  const { t } = useTranslation()
  const { formatMoney } = useMoney()
  const id = useId()
  const end = Math.max(STEP, Math.ceil(highest / STEP) * STEP)

  const fromFilter = () => {
    const to = Math.min(max ?? end, end)
    return [Math.min(min ?? 0, to), to]
  }
  // Where the thumbs are, also while one is dragged
  const [range, setRange] = useState<ReadonlyArray<number>>(fromFilter)
  // Such as the button that clears every filter
  useEffect(() => setRange(fromFilter()), [min, max, end])

  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <div className="flex justify-between gap-2 text-sm">
        <span id={id} className="font-medium">
          {label}
        </span>
        <span className="text-muted-foreground">
          {range.map(formatMoney).join(' – ')}
        </span>
      </div>
      <Slider
        value={range}
        onValueChange={setRange}
        onValueCommitted={([from, to]) =>
          onChange({
            min: from > 0 ? from : undefined,
            max: to < end ? to : undefined,
          })
        }
        min={0}
        max={end}
        step={STEP}
        disabled={highest === 0}
        thumbLabels={[t('table.from'), t('table.to')]}
        formatValue={formatMoney}
      />
    </div>
  )
}
