import { keepTyped, typedPattern } from '@/lib/number-input'
import { cn } from '@/lib/utils'
import type * as React from 'react'

type InputProps = React.ComponentProps<'input'> & {
  // What may be typed in, where it is not what the inputMode says
  allowed?: RegExp
}

// With inputMode "numeric" or "decimal" it takes only numbers, which the
// browser itself does not check: it only opens another keyboard on a phone
function Input({ className, type, onChange, allowed, ...props }: InputProps) {
  const pattern = allowed ?? typedPattern(props.inputMode)
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
        'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive',
        className,
      )}
      {...props}
      onChange={(event) => {
        if (
          pattern &&
          props.value !== undefined &&
          !keepTyped(event.target, String(props.value), pattern)
        ) {
          return
        }
        onChange?.(event)
      }}
    />
  )
}

export { Input }
