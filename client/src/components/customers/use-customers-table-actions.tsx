import { Link } from '@tanstack/react-router'
import { Ellipsis, Eye, Trash } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { customerName } from './customer-badges'
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Customer } from '@/types/customers'

export function useCustomersTableActions(
  onDelete: (customer: Customer) => void,
) {
  const { t } = useTranslation('customers')
  const { hasPermission } = useAuth()
  const canDelete = hasPermission(PERMISSIONS.DELETE_CUSTOMER)

  const actions: ColumnDef<AppTableFeatures, Customer> = {
    id: 'actions',
    enableHiding: false,
    cell: ({ row: { original: customer } }) => (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              // On a phone, level with the first line of the row
              className="data-popup-open:bg-muted text-muted-foreground flex size-8 max-md:-mt-1"
              size="icon"
            />
          }
        >
          <Ellipsis />
          <span className="sr-only">
            {t('actions.menu', { name: customerName(customer) })}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLinkItem
            render={
              <Link
                to="/customers/$customerId"
                params={{ customerId: String(customer.id) }}
              />
            }
          >
            <Eye />
            {t('actions.view')}
          </DropdownMenuLinkItem>
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onDelete(customer)}
              >
                <Trash />
                {t('actions.delete')}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    ),
    meta: { headerClassName: 'w-12', cellClassName: 'w-12 max-md:align-top' },
  }

  return { actions }
}
