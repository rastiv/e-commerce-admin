import {
  House,
  Languages,
  ListTree,
  ShoppingCart,
  SquarePercent,
  Tag,
  Tags,
  Users,
  UsersRound,
} from 'lucide-react'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'

export function useSidebarData() {
  const { hasPermission } = useAuth()

  const sidebarData = []

  hasPermission(PERMISSIONS.VIEW_DASHBOARD) &&
    sidebarData.push({
      title: 'Home',
      to: '/dashboard',
      icon: House,
    })

  hasPermission(PERMISSIONS.VIEW_USERS) &&
    sidebarData.push({
      title: 'Users',
      to: '/users',
      icon: UsersRound,
    })

  hasPermission(PERMISSIONS.VIEW_CUSTOMERS) &&
    sidebarData.push({
      title: 'Customers',
      to: '/customers',
      icon: Users,
    })

  hasPermission(PERMISSIONS.VIEW_BRANDS) &&
    sidebarData.push({
      title: 'Brands',
      to: '/brands',
      icon: Tag,
    })

  hasPermission(PERMISSIONS.VIEW_CATEGORIES) &&
    sidebarData.push({
      title: 'Categories',
      to: '/categories',
      icon: ListTree,
    })

  hasPermission(PERMISSIONS.VIEW_PRODUCTS) &&
    sidebarData.push({
      title: 'Products',
      to: '/products',
      icon: Tags,
    })

  hasPermission(PERMISSIONS.VIEW_ORDERS) &&
    sidebarData.push({
      title: 'Orders',
      to: '/orders',
      icon: ShoppingCart,
    })

  hasPermission(PERMISSIONS.VIEW_DISCOUNTS) &&
    sidebarData.push({
      title: 'Discounts',
      to: '/discounts',
      icon: SquarePercent,
    })

  hasPermission(PERMISSIONS.VIEW_LANGUAGES) &&
    sidebarData.push({
      title: 'Languages',
      to: '/languages',
      icon: Languages,
    })

  return sidebarData
}
