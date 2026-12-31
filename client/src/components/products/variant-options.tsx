import { useId, useState } from 'react'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Plus, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { COLOR_IDS } from '@/lib/colors'
import { toggleChipClassName } from '../common/toggle-chip'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { ColorSwatch } from './product-variants'
import { splitSizes } from './variant-rows'
import type { Color } from '@/lib/colors'

// The colors a product comes in
export function VariantColors({
  colors,
  onChange,
}: {
  colors: Array<Color>
  onChange: (colors: Array<Color>) => void
}) {
  const { t } = useTranslation('products')
  const { colorLabel } = useLabels()
  const colorsId = useId()
  return (
    <div className="space-y-1.25">
      <span id={colorsId} className="block text-sm font-medium">
        {t('form.colors')}
      </span>
      <ToggleGroup
        multiple
        aria-labelledby={colorsId}
        value={colors}
        onValueChange={(next: Array<string>) =>
          // The chosen colors keep their order, and a new one goes last
          onChange([
            ...colors.filter((color) => next.includes(color)),
            ...COLOR_IDS.filter(
              (color) => next.includes(color) && !colors.includes(color),
            ),
          ])
        }
        className="flex flex-wrap gap-2"
      >
        {COLOR_IDS.map((color) => (
          <Toggle key={color} value={color} className={toggleChipClassName}>
            <ColorSwatch color={color} />
            {colorLabel(color)}
          </Toggle>
        ))}
      </ToggleGroup>
      <p className="text-muted-foreground text-sm">{t('form.colorsHint')}</p>
    </div>
  )
}

// The sizes a product comes in. Several can be added at once.
export function VariantSizes({
  sizes,
  onChange,
}: {
  sizes: Array<string>
  onChange: (sizes: Array<string>) => void
}) {
  const { t } = useTranslation('products')
  const sizesId = useId()
  const [newSizes, setNewSizes] = useState('')

  const addSizes = () => {
    const known = new Set(sizes.map((size) => size.toLowerCase()))
    const added = splitSizes(newSizes).filter((size) => {
      const isKnown = known.has(size.toLowerCase())
      known.add(size.toLowerCase())
      return !isKnown
    })
    if (added.length) onChange([...sizes, ...added])
    setNewSizes('')
  }

  return (
    <div className="space-y-1.25">
      <label htmlFor={sizesId} className="block text-sm font-medium">
        {t('form.sizes')}
      </label>
      {sizes.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {sizes.map((size) => (
            <li
              key={size}
              className="border-brand bg-brand/10 flex h-8 items-center rounded-md border pl-3 text-sm"
            >
              {size}
              <button
                type="button"
                aria-label={t('form.removeSize', { size })}
                onClick={() => onChange(sizes.filter((item) => item !== size))}
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex size-8 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2 sm:max-w-80">
        <Input
          id={sizesId}
          value={newSizes}
          placeholder={t('form.addSize')}
          autoComplete="off"
          onChange={(event) => setNewSizes(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            // Adds the size, and does not send the form
            event.preventDefault()
            addSizes()
          }}
        />
        <Button
          type="button"
          variant="outline"
          onClick={addSizes}
          disabled={!newSizes.trim()}
        >
          <Plus />
          {t('form.add')}
        </Button>
      </div>
      <p className="text-muted-foreground text-sm">{t('form.sizesHint')}</p>
    </div>
  )
}
