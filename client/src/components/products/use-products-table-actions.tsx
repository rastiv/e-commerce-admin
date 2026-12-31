import { Link } from '@tanstack/react-router'
import { Ellipsis, Pencil, Trash } from 'lucide-react'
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
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Product } from '@/types/product'

export function useProductsTableActions(onDelete: (product: Product) => void) {
  const { t } = useTranslation('products')
  const { hasPermission } = useAuth()

  const canEdit = hasPermission(PERMISSIONS.EDIT_PRODUCT)
  const canDelete = hasPermission(PERMISSIONS.DELETE_PRODUCT)

  const actions: ColumnDef<AppTableFeatures, Product> | null =
    canEdit || canDelete
      ? {
          id: 'actions',
          enableHiding: false,
          cell: ({ row: { original: product } }) => (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    // Level with the first line of the name
                    className="data-popup-open:bg-muted text-muted-foreground flex size-8 max-md:-mt-1"
                    size="icon"
                  />
                }
              >
                <Ellipsis />
                <span className="sr-only">
                  {t('actions.menu', { name: product.name })}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canEdit && (
                  <DropdownMenuLinkItem
                    render={
                      <Link
                        to="/products/$productId"
                        params={{ productId: String(product.id) }}
                      />
                    }
                  >
                    <Pencil />
                    {t('actions.edit')}
                  </DropdownMenuLinkItem>
                )}
                {canEdit && canDelete && <DropdownMenuSeparator />}
                {canDelete && (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDelete(product)}
                  >
                    <Trash />
                    {t('actions.delete')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ),
          meta: {
            headerClassName: 'w-12',
            cellClassName: 'w-12 max-md:align-top',
          },
        }
      : null

  return { actions }
}
