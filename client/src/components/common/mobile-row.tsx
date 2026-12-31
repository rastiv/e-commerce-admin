import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import type { ReactNode } from 'react'

type MobileRowProps = {
  // What the row is about, for screen readers
  name: string
  details: Array<{ label: string; value: ReactNode }>
  // What always shows, such as the name
  children: ReactNode
}

// A table row on a phone: its main cell, and the other columns below it once
// it is opened
export function MobileRow({ name, details, children }: MobileRowProps) {
  const { t } = useTranslation()
  const [expand, setExpand] = useState(false)

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-2">
        {children}
        <Button
          variant="ghost"
          size="icon"
          type="button"
          // Level with the first line of the name, as the actions are
          className="-mt-1.5 size-8"
          aria-expanded={expand}
          onClick={() => setExpand(!expand)}
        >
          <ChevronDown
            className={cn('h-4 w-4', expand ? 'rotate-180' : 'rotate-0')}
          />
          <span className="sr-only">{t('table.details', { name })}</span>
        </Button>
      </div>
      {expand && (
        <dl className="grid grid-cols-[100px_1fr] items-start gap-x-2 gap-y-1.5 py-2 text-sm whitespace-normal">
          {details.map(({ label, value }) => (
            <div key={label} className="contents">
              {/* Two lines of a long label stay close, and the first one level with
                  the value */}
              <dt className="text-muted-foreground pt-0.5 leading-4 font-medium">
                {label}:
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
