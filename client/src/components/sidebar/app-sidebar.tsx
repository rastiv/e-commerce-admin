import { useTranslation } from 'react-i18next'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { Logo } from '../common/logo'
import { SidebarItems } from './sidebar-items'

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { t } = useTranslation()
  return (
    <Sidebar {...props}>
      <SidebarHeader className="border-b mb-2 py-0">
        <SidebarMenu>
          <SidebarMenuItem className="flex items-center h-15">
            <Logo />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="px-1.5">
        <SidebarMenu>
          <SidebarItems />
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="border-t py-3 mt-2">
        <SidebarMenu>
          <SidebarMenuItem>
            {t('sidebar.version', { version: '1.0' })}
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
