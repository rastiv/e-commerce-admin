import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Link, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { deleteUser, usersQueryOptions } from '@/api/users'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { useListDelete } from '@/hooks/use-list-delete'
import { useLoadError } from '@/hooks/use-load-error'
import { Button } from '../ui/button'
import { Spinner } from '../common/spinner'
import { DataTable } from '../common/data-table'
import { useUsersTableColumns } from './use-users-table-columns'
import { useUsersTableActions } from './use-users-table-actions'
import { useChangePasswordDialog } from './use-change-password-dialog'
import { UsersTableFilters } from './users-table-filters'
import type { UsersPageSearchType } from '@/types/search'

export function UsersScreen() {
  const { t } = useTranslation(['users', 'common'])
  const { hasPermission } = useAuth()
  const search: UsersPageSearchType = useSearch({ strict: false })

  const { dialog: changePasswordDialog, openDialog } = useChangePasswordDialog()
  const { dialog: confirmDeleteDialog, confirmDelete } = useConfirmDialog()

  const { data: users, isLoading, error } = useQuery(usersQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns('users', [
    'createdAt',
    'updatedAt',
  ])

  useLoadError(error, (message) => t('toast.loadFailed', { message }))

  const remove = useListDelete({
    deleteItem: deleteUser,
    to: '/users',
    search,
    rowCount: users?.data.length,
    refresh: ['users'],
    deletedText: t('toast.deleted'),
    toFailedText: (message) => t('toast.deleteFailed', { message }),
  })

  const handleDelete = async (userId: number, name: string) => {
    const confirmed = await confirmDelete({
      title: t('delete.title'),
      description: t('delete.description'),
      name: name,
    })
    if (confirmed) remove(userId)
  }

  const handleChangePassword = (userId: number, email: string) => {
    openDialog({ userId, email })
  }

  const { columns } = useUsersTableColumns()
  const { actions } = useUsersTableActions(handleChangePassword, handleDelete)
  const allColumns = actions ? [...columns, actions] : columns

  if (isLoading) {
    return <Spinner />
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-semibold">{t('title')}</h3>
        {hasPermission(PERMISSIONS.ADD_USER) && (
          <Link to="/users/create">
            <Button>
              <Plus className="h-4 w-4" /> {t('create')}
            </Button>
          </Link>
        )}
      </div>

      <DataTable
        data={users?.data || []}
        tableName="users"
        total={users?.total ?? 0}
        routerKey="/users"
        columns={allColumns}
        sortableColumns={{
          id: t('columns.id'),
          name: t('columns.name'),
          email: t('columns.email'),
          role: t('columns.role'),
          status: t('columns.status'),
          createdAt: t('columns.createdAt'),
          updatedAt: t('columns.updatedAt'),
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText={t('empty')}
        filterComponent={UsersTableFilters}
      />

      {changePasswordDialog}
      {confirmDeleteDialog}
    </div>
  )
}
