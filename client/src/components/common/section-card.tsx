import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

// A card with its title in a band of its own, over a light gradient and a
// faded icon of what the card is about. Both are gray, as color on these
// pages tells the status.
export function SectionCard({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <Card className="from-foreground/8 relative isolate gap-4 overflow-hidden bg-linear-to-bl to-transparent to-50% pt-0 pb-5">
      <Icon
        aria-hidden
        strokeWidth={1.5}
        className="text-foreground pointer-events-none absolute top-2 right-4 -z-10 size-9 opacity-20"
      />
      <CardHeader className="bg-foreground/3 border-b px-5 py-3.5 [.border-b]:pb-3.5">
        <CardTitle className="text-lg leading-6">
          <h4>{title}</h4>
        </CardTitle>
      </CardHeader>
      <CardContent className="px-5">{children}</CardContent>
    </Card>
  )
}
