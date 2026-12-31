import { Ellipsis } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import type { ReactNode } from 'react'

type RowMenuProps = {
  // For screen readers. Names the row, such as "Actions for Trailforge".
  label: string
  // "secondary" stands out on a picture
  variant?: 'ghost' | 'secondary'
  className?: string
  disabled?: boolean
  // The DropdownMenuItems
  children: ReactNode
}

// The "…" button with the actions of one row or card
export function RowMenu({
  label,
  variant = 'ghost',
  className,
  disabled,
  children,
}: RowMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant={variant}
            size="icon"
            disabled={disabled}
            className={cn(
              'size-8 shrink-0',
              variant === 'ghost' &&
                'data-popup-open:bg-muted text-muted-foreground',
              className,
            )}
          />
        }
      >
        <Ellipsis />
        <span className="sr-only">{label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  )
}
