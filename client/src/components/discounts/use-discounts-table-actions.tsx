import { Link } from '@tanstack/react-router'
import { Ellipsis, Pencil, Power, ShoppingBag, Trash } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { rememberOrdersOrigin } from '@/lib/orders-origin'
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
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Discount } from '@/types/discount'

type Handlers = {
  onSwitch: (discount: Discount) => void
  onDelete: (discount: Discount) => void
}

export function useDiscountsTableActions({ onSwitch, onDelete }: Handlers) {
  const { t } = useTranslation('discounts')
  const { hasPermission } = useAuth()
  const canEdit = hasPermission(PERMISSIONS.EDIT_DISCOUNT)
  const canDelete = hasPermission(PERMISSIONS.DELETE_DISCOUNT)

  const actions: ColumnDef<AppTableFeatures, Discount> = {
    id: 'actions',
    enableHiding: false,
    cell: ({ row: { original: discount } }) => (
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
            {t('actions.menu', { code: discount.code })}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canEdit && (
            <DropdownMenuLinkItem
              render={
                <Link
                  to="/discounts/$discountId"
                  params={{ discountId: String(discount.id) }}
                />
              }
            >
              <Pencil />
              {t('actions.edit')}
            </DropdownMenuLinkItem>
          )}
          <DropdownMenuLinkItem
            render={
              <Link
                to="/orders"
                search={{ discountId: discount.id } as never}
                onClick={() => rememberOrdersOrigin(discount.id)}
              />
            }
          >
            <ShoppingBag />
            {t('actions.orders')}
          </DropdownMenuLinkItem>
          {canEdit && (
            <DropdownMenuItem onClick={() => onSwitch(discount)}>
              <Power />
              {t(discount.isActive ? 'actions.switchOff' : 'actions.switchOn')}
            </DropdownMenuItem>
          )}
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onDelete(discount)}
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
