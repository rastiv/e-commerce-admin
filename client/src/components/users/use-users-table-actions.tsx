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
import type { UsersList } from '@/types/user'
import type { AppTableFeatures } from '@/lib/table-features'
import type { ColumnDef } from '@tanstack/react-table'

export function useUsersTableActions(
  onChangePassword: (userId: number, email: string) => void,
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
            const { id, email, isDefault, firstName, lastName } = row.original

            if (isDefault) {
              return null
            }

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
                  {hasPermission(PERMISSIONS.EDIT_USER) && (
                    <>
                      <Link
                        to="/users/$userId"
                        params={{ userId: id.toString() }}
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
                      {hasPermission(PERMISSIONS.DELETE_USER) &&
                        id !== currentUser?.id && <DropdownMenuSeparator />}
                    </>
                  )}
                  {hasPermission(PERMISSIONS.DELETE_USER) &&
                    id !== currentUser?.id && (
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
