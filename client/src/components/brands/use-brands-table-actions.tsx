import { Ellipsis, Pencil, Trash } from 'lucide-react'
import { Link } from '@tanstack/react-router'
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
import type { AppTableFeatures } from '@/lib/table-features'
import type { ColumnDef } from '@tanstack/react-table'
import type { BrandsList } from '@/types/brand'

export function useBrandsTableActions(
  onDelete: (brandId: number, name: string) => void,
) {
  const { t } = useTranslation(['brands', 'common'])
  const { hasPermission } = useAuth()

  const actions: ColumnDef<AppTableFeatures, BrandsList> | null =
    hasPermission(PERMISSIONS.EDIT_BRAND) &&
    hasPermission(PERMISSIONS.DELETE_BRAND)
      ? {
          id: 'actions',
          enableHiding: false,
          cell: ({ row }) => {
            const { id, name } = row.original

            return (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      className="data-popup-open:bg-muted text-muted-foreground flex size-8"
                      size="icon"
                    />
                  }
                >
                  <Ellipsis />
                  <span className="sr-only">{t('common:table.openMenu')}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {hasPermission(PERMISSIONS.EDIT_BRAND) && (
                    <>
                      <DropdownMenuLinkItem
                        render={
                          <Link
                            to="/brands/$brandId"
                            params={{ brandId: id.toString() }}
                          />
                        }
                      >
                        <Pencil />
                        {t('actions.edit')}
                      </DropdownMenuLinkItem>
                      {hasPermission(PERMISSIONS.DELETE_BRAND) && (
                        <DropdownMenuSeparator />
                      )}
                    </>
                  )}
                  {hasPermission(PERMISSIONS.DELETE_BRAND) && (
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => onDelete(id, name)}
                    >
                      <Trash />
                      {t('actions.delete')}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )
          },
          meta: {
            headerClassName: 'w-12',
            cellClassName: 'w-12 max-md:align-top max-md:pt-2.5',
          },
        }
      : null

  return { actions }
}
