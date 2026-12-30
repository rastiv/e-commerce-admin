import { Slider as SliderPrimitive } from '@base-ui/react/slider'

import { cn } from '@/lib/utils'

type SliderProps = SliderPrimitive.Root.Props<ReadonlyArray<number>> & {
  value: ReadonlyArray<number>
  // One for each thumb, read by a screen reader
  thumbLabels: ReadonlyArray<string>
  // The value of a thumb as it is read, such as an amount
  formatValue?: (value: number) => string
}

// Base UI's Slider with one thumb for each value, so two values make a range.
// Each thumb has a hidden <input type="range">, which the arrow keys move.
function Slider({
  className,
  value,
  thumbLabels,
  formatValue = String,
  ...props
}: SliderProps) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn('w-full', className)}
      value={value}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center py-2 select-none data-disabled:opacity-50">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="bg-muted relative h-1.5 w-full grow overflow-hidden rounded-full select-none"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-brand h-full select-none"
          />
        </SliderPrimitive.Track>
        {value.map((_, index) => (
          <SliderPrimitive.Thumb
            key={index}
            index={index}
            data-slot="slider-thumb"
            getAriaLabel={() => thumbLabels[index]}
            getAriaValueText={(_text, thumbValue) => formatValue(thumbValue)}
            className="border-brand ring-ring/50 block size-4 shrink-0 rounded-full border bg-white shadow-sm transition-[color,box-shadow] select-none hover:ring-4 has-focus-visible:ring-4"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
