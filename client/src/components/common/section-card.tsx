import { Card, CardContent } from '../ui/card'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

// A card with an icon of what it is about, its title and, at the end, the one
// thing to know at a glance, such as a status or a count. The icon is gray, as
// color on these pages tells the status.
export function SectionCard({
  title,
  icon: Icon,
  aside,
  children,
}: {
  title: string
  icon: LucideIcon
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    // As narrow as its column, so that a long name in it is cut
    <Card className="min-w-0 gap-4 py-5">
      {/* A long text at the end goes below the title on a narrow card */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-5">
        <div className="flex items-center gap-3">
          <span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-lg">
            <Icon aria-hidden className="size-4.5" />
          </span>
          <h4 className="text-lg leading-6 font-semibold">{title}</h4>
        </div>
        {aside && <div className="text-muted-foreground text-sm">{aside}</div>}
      </div>
      <CardContent className="px-5">{children}</CardContent>
    </Card>
  )
}
