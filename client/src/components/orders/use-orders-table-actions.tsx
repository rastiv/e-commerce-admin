import { Ellipsis, Trash } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Order } from '@/types/order'

export function useOrdersTableActions(onDelete: (order: Order) => void) {
  const { t } = useTranslation(['orders', 'common'])
  const { hasPermission } = useAuth()

  const actions: ColumnDef<AppTableFeatures, Order> | null = hasPermission(
    PERMISSIONS.DELETE_ORDER,
  )
    ? {
        id: 'actions',
        enableHiding: false,
        // Only a cancelled order with nothing left to refund can be deleted,
        // as the API requires
        cell: ({ row: { original: order } }) =>
          order.status === 'cancelled' &&
          order.balance === 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    className="data-popup-open:bg-muted text-muted-foreground -mt-1 flex size-8"
                    size="icon"
                  />
                }
              >
                <Ellipsis />
                <span className="sr-only">
                  {t('actions.menu', { id: order.id })}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => onDelete(order)}
                >
                  <Trash />
                  {t('common:dialog.delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ),
        meta: { headerClassName: 'w-12', cellClassName: 'w-12 align-top' },
      }
    : null

  return { actions }
}
