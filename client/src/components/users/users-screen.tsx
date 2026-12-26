import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { Link, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { deleteUser, usersQueryOptions } from '@/api/users'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { Button } from '../ui/button'
import { Spinner } from '../common/spinner'
import { DataTable } from '../common/data-table'
import { useUsersTableColumns } from './use-users-table-columns'
import { useUsersTableActions } from './use-users-table-actions'
import { useChangePasswordDialog } from './use-change-password-dialog'
import { UsersTableFilters } from './users-table-filters'
import type { UsersList } from '@/types/user'
import type { UsersPageSearchType } from '@/types/search'

export function UsersScreen() {
  const { t } = useTranslation(['users', 'common'])
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const search: UsersPageSearchType = useSearch({ strict: false })

  const { dialog: changePasswordDialog, openDialog } = useChangePasswordDialog()
  const { dialog: confirmDeleteDialog, confirm } = useConfirmDialog()

  const { data: users, isLoading, error } = useQuery(usersQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns('users', [
    'createdAt',
    'updatedAt',
  ])

  // A 401 signs the user out in lib/api-client.ts
  if (error) {
    toast.error(t('toast.loadFailed', { message: apiErrorMessage(error) }))
  }

  const { mutate } = useMutation({
    mutationFn: deleteUser,
    onMutate: async (userId) => {
      await queryClient.cancelQueries({
        queryKey: usersQueryOptions(search).queryKey,
      })
      const previousUsers = queryClient.getQueryData(
        usersQueryOptions(search).queryKey,
      )
      queryClient.setQueryData(
        usersQueryOptions(search).queryKey,
        (old: { data: Array<UsersList>; total: number } | undefined) =>
          old
            ? {
                data: old.data.filter((user) => user.id !== userId),
                total: old.total - 1,
              }
            : undefined,
      )
      return { previousUsers }
    },
    onSuccess: () => {
      toast.success(t('toast.deleted'))
    },
    onError: (err, _variables, context) => {
      queryClient.setQueryData(
        usersQueryOptions(search).queryKey,
        context?.previousUsers,
      )
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(err) }))
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: usersQueryOptions(search).queryKey,
      })
    },
  })

  const handleDelete = async (userId: number, name: string) => {
    const confirmed = await confirm({
      title: t('delete.title'),
      description: (
        <>
          {t('delete.description')}
          <strong className="block font-semibold">{name}</strong>
        </>
      ),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
    })
    if (confirmed) {
      mutate(userId)
    }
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
