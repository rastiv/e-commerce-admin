import { Link } from '@tanstack/react-router'
import { Pencil, Trash } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { RowMenu } from '../common/row-menu'
import {
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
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
            <RowMenu
              label={t('actions.menu', { name: product.name })}
              // On a phone, level with the first line of the row
              className="max-md:-mt-1"
            >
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
            </RowMenu>
          ),
          meta: {
            headerClassName: 'w-12',
            cellClassName: 'w-12 max-md:align-top',
          },
        }
      : null

  return { actions }
}
