import { Link, useMatchRoute } from '@tanstack/react-router'
import { SidebarMenu, useSidebar } from '../ui/sidebar'
import { useSidebarData } from './use-sidebar-data'

export function SidebarItems() {
  const { open } = useSidebar()
  const matchRoute = useMatchRoute()
  const data = useSidebarData()

  return (
    <SidebarMenu className="space-y-1/2">
      {data.map((item, index) => {
        const isActive = matchRoute({ to: item.to })
        if (isActive) {
          return (
            <div
              key={`${item.title}.${index}`}
              className="text-sm px-2 py-2 rounded-sm transition-colors flex items-center gap-3 relative group text-gray-700 bg-gray-200 dark:bg-gray-700 dark:text-gray-300"
            >
              <item.icon className="w-5 h-5 text-logo-blue" />
              {open && <span className="font-semibold">{item.title}</span>}
            </div>
          )
        }

        return (
          <Link
            key={`${item.title}.${index}`}
            to={item.to}
            title={item.title}
            activeProps={{ className: 'bg-gray-200 dark:bg-gray-700' }}
            className="text-sm px-2 py-2 rounded-sm hover:bg-gray-200 transition-colors flex items-center gap-2 relative group text-gray-700 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            <div className="flex items-center gap-3">
              <item.icon className="w-5 h-5 text-logo-blue" />
              {open && <span className="font-semibold">{item.title}</span>}
            </div>
          </Link>
        )
      })}
    </SidebarMenu>
  )
}
