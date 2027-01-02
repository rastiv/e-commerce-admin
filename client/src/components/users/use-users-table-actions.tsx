import { Pencil, Trash } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { RowMenu } from '../common/row-menu'
import {
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
} from '../ui/dropdown-menu'
import type { UsersList } from '@/types/user'
import type { AppTableFeatures } from '@/lib/table-features'
import type { ColumnDef } from '@tanstack/react-table'

export function useUsersTableActions(
  onDelete: (userId: number, name: string) => void,
) {
  const { t } = useTranslation(['users', 'common'])
  const { hasPermission, currentUser } = useAuth()

  const actions: ColumnDef<AppTableFeatures, UsersList> | null =
    hasPermission(PERMISSIONS.EDIT_USER) &&
    hasPermission(PERMISSIONS.DELETE_USER)
      ? {
          id: 'actions',
          enableHiding: false,
          cell: ({ row }) => {
            const { id, isDefault, firstName, lastName } = row.original
            // No one deletes a demo account or their own (the API refuses
            // both)
            const canDelete =
              hasPermission(PERMISSIONS.DELETE_USER) &&
              !isDefault &&
              id !== currentUser?.id

            return (
              <RowMenu label={t('common:table.openMenu')}>
                {hasPermission(PERMISSIONS.EDIT_USER) && (
                  <>
                    <DropdownMenuLinkItem
                      render={
                        <Link
                          to="/users/$userId"
                          params={{ userId: id.toString() }}
                        />
                      }
                    >
                      <Pencil />
                      {t('actions.edit')}
                    </DropdownMenuLinkItem>
                    {canDelete && <DropdownMenuSeparator />}
                  </>
                )}
                {canDelete && (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDelete(id, `${firstName} ${lastName}`)}
                  >
                    <Trash />
                    {t('actions.delete')}
                  </DropdownMenuItem>
                )}
              </RowMenu>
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
