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
import type { Product } from '@/types/product'

export function useProductsTableActions(onDelete: (product: Product) => void) {
  const { t } = useTranslation('products')
  const { hasPermission } = useAuth()

  const actions: ColumnDef<AppTableFeatures, Product> | null = hasPermission(
    PERMISSIONS.DELETE_PRODUCT,
  )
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
                  className="data-popup-open:bg-muted text-muted-foreground -mt-1 flex size-8"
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
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onDelete(product)}
              >
                <Trash />
                {t('actions.delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
        meta: { headerClassName: 'w-12', cellClassName: 'w-12 align-top' },
      }
    : null

  return { actions }
}
