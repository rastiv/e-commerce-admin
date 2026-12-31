import {
  House,
  ListTree,
  ReceiptText,
  Settings,
  ShoppingCart,
  SquarePercent,
  Tag,
  Tags,
  Users,
  UsersRound,
} from 'lucide-react'
import { useAuth } from '@/context/auth-context'
import { settingsPagesFor } from '@/components/settings/use-settings-pages'
import { PERMISSIONS } from '@/lib/roles'
import type { CommonKey } from '@/lib/i18n'
import type { LucideIcon } from 'lucide-react'

type SidebarItem = {
  titleKey: CommonKey
  to: string
  icon: LucideIcon
}

export function useSidebarData() {
  const { hasPermission } = useAuth()

  const sidebarData: Array<SidebarItem> = []

  hasPermission(PERMISSIONS.VIEW_DASHBOARD) &&
    sidebarData.push({
      titleKey: 'nav.home',
      to: '/dashboard',
      icon: House,
    })

  hasPermission(PERMISSIONS.VIEW_USERS) &&
    sidebarData.push({
      titleKey: 'nav.users',
      to: '/users',
      icon: UsersRound,
    })

  hasPermission(PERMISSIONS.VIEW_CUSTOMERS) &&
    sidebarData.push({
      titleKey: 'nav.customers',
      to: '/customers',
      icon: Users,
    })

  hasPermission(PERMISSIONS.VIEW_BRANDS) &&
    sidebarData.push({
      titleKey: 'nav.brands',
      to: '/brands',
      icon: Tag,
    })

  hasPermission(PERMISSIONS.VIEW_CATEGORIES) &&
    sidebarData.push({
      titleKey: 'nav.categories',
      to: '/categories',
      icon: ListTree,
    })

  hasPermission(PERMISSIONS.VIEW_PRODUCTS) &&
    sidebarData.push({
      titleKey: 'nav.products',
      to: '/products',
      icon: Tags,
    })

  hasPermission(PERMISSIONS.VIEW_ORDERS) &&
    sidebarData.push({
      titleKey: 'nav.orders',
      to: '/orders',
      icon: ShoppingCart,
    })

  hasPermission(PERMISSIONS.VIEW_PAYMENTS) &&
    sidebarData.push({
      titleKey: 'nav.orderPayments',
      to: '/payments',
      icon: ReceiptText,
    })

  hasPermission(PERMISSIONS.VIEW_DISCOUNTS) &&
    sidebarData.push({
      titleKey: 'nav.discounts',
      to: '/discounts',
      icon: SquarePercent,
    })

  settingsPagesFor(hasPermission).length > 0 &&
    sidebarData.push({
      titleKey: 'nav.settings',
      to: '/settings',
      icon: Settings,
    })

  return sidebarData
}
