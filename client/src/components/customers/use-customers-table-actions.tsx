import { Ellipsis, KeyRound, Pencil, Trash } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import type { AppTableFeatures } from '@/lib/table-features'
import type { ColumnDef } from '@tanstack/react-table'
import type { CustomersList } from '@/types/customers'

export function useCustomerTableActions(
  onChangePassword: (customerId: number, email: string) => void,
  onDelete: (customerId: number, name: string) => void,
) {
  const { t } = useTranslation(['customers', 'common'])
  const { hasPermission } = useAuth()

  const actions: ColumnDef<AppTableFeatures, CustomersList> | null =
    hasPermission(PERMISSIONS.EDIT_CUSTOMER) &&
    hasPermission(PERMISSIONS.DELETE_CUSTOMER)
      ? {
          id: 'actions',
          enableHiding: false,
          cell: ({ row }) => {
            const { id, email, firstName, lastName } = row.original

            return (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="data-[state=open]:bg-muted text-muted-foreground flex size-8"
                    size="icon"
                  >
                    <Ellipsis />
                    <span className="sr-only">
                      {t('common:table.openMenu')}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {hasPermission(PERMISSIONS.EDIT_CUSTOMER) && (
                    <>
                      <Link
                        to="/customers/$customerId"
                        params={{ customerId: id.toString() }}
                      >
                        <DropdownMenuItem>
                          <Pencil />
                          {t('actions.edit')}
                        </DropdownMenuItem>
                      </Link>
                      <DropdownMenuItem
                        onClick={() => onChangePassword(id, email)}
                      >
                        <KeyRound />
                        {t('actions.changePassword')}
                      </DropdownMenuItem>
                      {hasPermission(PERMISSIONS.DELETE_CUSTOMER) && (
                        <DropdownMenuSeparator />
                      )}
                    </>
                  )}
                  {hasPermission(PERMISSIONS.DELETE_CUSTOMER) && (
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => onDelete(id, `${firstName} ${lastName}`)}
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
            cellClassName: 'w-12 align-top pt-2.5',
          },
        }
      : null

  return { actions }
}
