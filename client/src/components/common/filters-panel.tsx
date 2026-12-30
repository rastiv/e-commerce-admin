import { useState } from 'react'
import { Funnel } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../ui/sheet'
import type { ReactNode } from 'react'

type FiltersPanelProps = {
  // How many filters are in use
  count: number
  onClear: () => void
  // The button that closes the panel, such as "Show 12 products"
  showLabel: string
  children: ReactNode
}

// A button with the number of filters in use, which opens them in a panel
// on the right. Each choice applies at once.
export function FiltersPanel({
  count,
  onClear,
  showLabel,
  children,
}: FiltersPanelProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        variant="outline"
        title={t('table.filters')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Funnel />
        <span className="sr-only">{t('table.filters')}</span>
        {count > 0 && (
          <span className="bg-brand flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs text-white dark:text-black">
            {count}
          </span>
        )}
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        {/* On a phone a little wider than the menu on the left (18rem), with
            the page still in sight */}
        <SheetContent className="w-80 max-w-[85vw] gap-0 sm:w-96">
          <SheetHeader className="border-b">
            <SheetTitle>{t('table.filters')}</SheetTitle>
          </SheetHeader>

          <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
            {children}
          </div>

          <div className="flex flex-wrap gap-2 border-t p-4">
            <Button
              variant="outline"
              className="flex-1"
              disabled={count === 0}
              onClick={onClear}
            >
              {t('table.clearFilters')}
            </Button>
            <Button className="flex-1" onClick={() => setOpen(false)}>
              {showLabel}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
