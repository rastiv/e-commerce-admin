import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { isStock } from '@/schemas/product-form'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import type { Color } from '@/lib/colors'

const ALL = 'all'

type FillStockProps = {
  // The colors to choose from, or none to fill every row
  colors: Array<Color>
  // null for every color
  onFill: (stock: string, color: Color | null) => void
}

// Writes the same stock in all the rows, or in those of one color
export function FillStock({ colors, onFill }: FillStockProps) {
  const { t } = useTranslation('products')
  const { colorLabel } = useLabels()
  const id = useId()
  const [stock, setStock] = useState('')
  const [chosen, setChosen] = useState<string>(ALL)
  // A color that has been taken out since is no longer a choice
  const color = colors.find((item) => item === chosen) ?? null
  const options = [
    { value: ALL, label: t('form.fillAll') },
    ...colors.map((item) => ({ value: item, label: colorLabel(item) })),
  ]

  const fill = () => {
    if (!isStock(stock)) return
    onFill(stock.trim(), color)
    setStock('')
  }

  return (
    <div className="space-y-1.25">
      <label htmlFor={id} className="block text-sm font-medium">
        {t('form.fillStock')}
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={stock}
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={stock !== '' && !isStock(stock)}
          onChange={(event) => setStock(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            // Fills the rows, and does not send the form
            event.preventDefault()
            fill()
          }}
          className="w-20 shrink-0 text-right tabular-nums sm:w-24"
        />
        {colors.length > 0 && (
          <Select
            items={options}
            value={color ?? ALL}
            onValueChange={(value) => setChosen(value ?? ALL)}
          >
            <SelectTrigger
              aria-label={t('form.fillFor')}
              className="min-w-0 flex-1 sm:w-44 sm:flex-none"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={fill}
          disabled={!isStock(stock)}
        >
          {t('form.fill')}
        </Button>
      </div>
    </div>
  )
}
