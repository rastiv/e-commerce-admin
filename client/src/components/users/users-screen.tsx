import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Button } from '../ui/button'
import { Spinner } from '../common/spinner'
import { DataTable } from '../common/data-table'
import { useUsersTableColumns } from './use-users-table-columns'
import { useUsersTableActions } from './use-users-table-actions'
import { useChangePasswordDialog } from './use-change-password-dialog'
import { UsersTableFilters } from './users-table-filters'
import type { UsersList } from '@/types/user'
import type { UsersPageSearchType } from '@/types/search'
import { deleteUser, usersQueryOptions } from '@/api/users'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'

export function UsersScreen() {
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const search: UsersPageSearchType = useSearch({ strict: false })

  const { dialog: changePasswordDialog, openDialog } = useChangePasswordDialog()
  const { dialog: confirmDeleteDialog, confirm } = useConfirmDialog()

  const { data: users, isLoading, error } = useQuery(usersQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns('users', [
    'createdAt',
    'updatedAt',
  ])

  if (error && error.message === 'unauthorized') {
    navigate({ to: '/login' })
  }
  if (error) {
    toast.error(`Something went wrong. ${error.message}`)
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
      toast.success('User deleted successfully')
    },
    onError: (err, _variables, context) => {
      queryClient.setQueryData(
        usersQueryOptions(search).queryKey,
        context?.previousUsers,
      )
      toast.error(`Failed to delete user. ${err.message}`)
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: usersQueryOptions(search).queryKey,
      })
    },
  })

  const handleDelete = async (userId: number, name: string) => {
    const confirmed = await confirm({
      title: 'Delete user',
      description: (
        <>
          Are you sure you want to delete
          <strong className="block font-semibold">{name}</strong>
        </>
      ),
      cancelText: 'Cancel',
      confirmText: 'Delete',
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
        <h3 className="text-2xl font-semibold">Users</h3>
        {hasPermission(PERMISSIONS.ADD_USER) && (
          <Link to="/users/create">
            <Button>
              <Plus className="h-4 w-4" /> Create user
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
          id: 'Id',
          name: 'Name',
          email: 'Email',
          role: 'Role',
          status: 'Status',
          createdAt: 'Created At',
          updatedAt: 'Updated At',
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText="No users available"
        filterComponent={UsersTableFilters}
      />

      {changePasswordDialog}
      {confirmDeleteDialog}
    </div>
  )
}
