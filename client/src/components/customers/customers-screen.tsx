import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { customersQueryOptions, deleteCustomer } from '@/api/customers'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { Button } from '../ui/button'
import { Spinner } from '../common/spinner'
import { DataTable } from '../common/data-table'
import { useChangeCustomerPasswordDialog } from './use-change-customer-password-dialog'
import { useCustomersTableColumns } from './use-customers-table-columns'
import { useCustomerTableActions } from './use-customers-table-actions'
import { CustomersTableFilters } from './customers-table-filters'
import type { CustomersList } from '@/types/customers'
import type { CustomersPageSearchType } from '@/types/search'

export function CustomersScreen() {
  const { t } = useTranslation(['customers', 'common'])
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const search: CustomersPageSearchType = useSearch({ strict: false })

  const { dialog: changeCustomerPasswordDialog, openDialog } =
    useChangeCustomerPasswordDialog()
  const { dialog: confirmDeleteDialog, confirm } = useConfirmDialog()

  const {
    data: customers,
    isLoading,
    error,
  } = useQuery(customersQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns('customers', [
    'city',
    'birthDate',
    'createdAt',
    'updatedAt',
  ])

  if (error && error.message === 'unauthorized') {
    navigate({ to: '/login' })
  }
  if (error) {
    toast.error(t('toast.loadFailed', { message: error.message }))
  }

  const { mutate } = useMutation({
    mutationFn: deleteCustomer,
    onMutate: async (customerId) => {
      await queryClient.cancelQueries({
        queryKey: customersQueryOptions(search).queryKey,
      })
      const previousCustomers = queryClient.getQueryData(
        customersQueryOptions(search).queryKey,
      )
      queryClient.setQueryData(
        customersQueryOptions(search).queryKey,
        (old: { data: Array<CustomersList>; total: number } | undefined) =>
          old
            ? {
                data: old.data.filter((customer) => customer.id !== customerId),
                total: old.total - 1,
              }
            : undefined,
      )
      return { previousCustomers }
    },
    onSuccess: () => {
      toast.success(t('toast.deleted'))
    },
    onError: (err, _variables, context) => {
      queryClient.setQueryData(
        customersQueryOptions(search).queryKey,
        context?.previousCustomers,
      )
      toast.error(t('toast.deleteFailed', { message: err.message }))
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: customersQueryOptions(search).queryKey,
      })
    },
  })

  const handleDelete = async (customerId: number, name: string) => {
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
      mutate(customerId)
    }
  }

  const handleChangePassword = (customerId: number, email: string) => {
    openDialog({ customerId, email })
  }

  const { columns } = useCustomersTableColumns()
  const { actions } = useCustomerTableActions(
    handleChangePassword,
    handleDelete,
  )

  const allColumns = actions ? [...columns, actions] : columns

  if (isLoading) {
    return <Spinner />
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-semibold">{t('title')}</h3>
        {hasPermission(PERMISSIONS.ADD_CUSTOMER) && (
          <Link to="/customers/create">
            <Button>
              <Plus className="h-4 w-4" /> {t('create')}
            </Button>
          </Link>
        )}
      </div>

      <DataTable
        data={customers?.data || []}
        tableName="customers"
        total={customers?.total ?? 0}
        routerKey="/customers"
        columns={allColumns}
        sortableColumns={{
          id: t('columns.id'),
          name: t('columns.name'),
          status: t('columns.status'),
          gender: t('columns.gender'),
          country: t('columns.country'),
          city: t('columns.city'),
          birthDate: t('columns.birthDate'),
          createdAt: t('columns.createdAt'),
          updatedAt: t('columns.updatedAt'),
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText={t('empty')}
        filterComponent={CustomersTableFilters}
      />

      {changeCustomerPasswordDialog}
      {confirmDeleteDialog}
    </div>
  )
}
