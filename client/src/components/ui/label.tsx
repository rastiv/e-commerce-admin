import { cn } from '@/lib/utils'
import type * as React from 'react'

// A plain <label>: Base UI has no separate label, and a native label
// already moves the focus to its control. peer-data-disabled dims it next
// to a disabled Base UI checkbox, switch or radio, which are spans.
function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return (
    <label
      data-slot="label"
      className={cn(
        'flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-data-disabled:cursor-not-allowed peer-data-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Label }
