import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { cn } from '@/lib/utils'

// Base UI's Tabs, in the shadcn/ui look. The active tab shows as
// data-active.
function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  )
}

// 'line' underlines the active tab. It is for the sections of a page, which
// may have the default tabs inside.
type TabsVariant = { variant?: 'default' | 'line' }

function TabsList({
  className,
  variant = 'default',
  ...props
}: TabsPrimitive.List.Props & TabsVariant) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        variant === 'line'
          ? 'flex h-10 w-full items-stretch overflow-x-auto border-b [scrollbar-width:none] sm:gap-2'
          : 'bg-muted text-muted-foreground inline-flex h-9 w-fit max-w-full items-center overflow-x-auto rounded-lg p-[3px]',
        className,
      )}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  variant = 'default',
  ...props
}: TabsPrimitive.Tab.Props & TabsVariant) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "text-muted-foreground hover:text-foreground data-active:text-foreground inline-flex items-center justify-center gap-1.5 text-sm font-medium whitespace-nowrap transition-[color,box-shadow] outline-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        variant === 'line'
          ? 'data-active:border-brand focus-visible:bg-accent border-b-2 border-transparent px-3 max-sm:gap-1 max-sm:px-1.5 max-sm:[&_svg]:size-3.5'
          : 'data-active:bg-background dark:data-active:border-input dark:data-active:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 h-full rounded-md border border-transparent px-3 py-1 focus-visible:ring-[3px] data-active:shadow-sm',
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn('flex-1 outline-none', className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
