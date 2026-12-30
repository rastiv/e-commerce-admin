import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  CUSTOMERS_DEFAULT_SORT,
  customersQueryOptions,
  deleteCustomer,
} from '@/api/customers'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { PERMISSIONS } from '@/lib/roles'
import { DataTable } from '../common/data-table'
import { Spinner } from '../common/spinner'
import { TableSearch } from '../common/table-search'
import { Button } from '../ui/button'
import { customerName } from './customer-badges'
import { CustomersFilters } from './customers-filters'
import { useCustomersTableActions } from './use-customers-table-actions'
import { useCustomersTableColumns } from './use-customers-table-columns'
import type { Customer } from '@/types/customers'
import type { CustomersPageSearchType } from '@/types/search'

// Where the browser keeps the hidden columns. Not "customers", which holds
// the choice for the columns the list had before the figures.
const TABLE_NAME = 'customer-list'

export function CustomersScreen() {
  const { t } = useTranslation(['customers', 'common'])
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const apiErrorMessage = useApiErrorMessage()
  const search: CustomersPageSearchType = useSearch({ strict: false })
  const { dialog: confirmDeleteDialog, confirm } = useConfirmDialog()

  const {
    data: customers,
    isLoading,
    error,
  } = useQuery(customersQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns(TABLE_NAME, [
    'country',
    'city',
    'gender',
    'birthDate',
    'createdAt',
    'updatedAt',
  ])

  const changeSearch = (next: CustomersPageSearchType) =>
    navigate({ to: '/customers', search: next as never })

  // A 401 signs the user out in lib/api-client.ts
  useEffect(() => {
    if (error) {
      toast.error(t('toast.loadFailed', { message: apiErrorMessage(error) }))
    }
  }, [error])

  const { mutate } = useMutation({
    mutationFn: deleteCustomer,
    onSuccess: () => {
      toast.success(t('toast.deleted'))
      // The last customer of a page leaves it empty
      const page = search._page ?? 1
      if (page > 1 && customers?.data.length === 1) {
        changeSearch({ ...search, _page: page - 1 })
      }
    },
    onError: (err) => {
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(err) }))
    },
    // Also after an error, such as a customer that someone else deleted
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['customers'] }),
  })

  const handleDelete = async (customer: Customer) => {
    // The API refuses it too, and also when all the orders are cancelled,
    // which do not count here
    if (customer.orderCount > 0) {
      await confirm({
        title: t('cannotDelete.title'),
        description: t('cannotDelete.description'),
        confirmText: t('common:dialog.ok'),
        hideCancel: true,
      })
      return
    }
    const confirmed = await confirm({
      title: t('delete.title'),
      description: (
        <>
          {t('delete.description')}
          <strong className="block font-semibold">
            {customerName(customer)}
          </strong>
        </>
      ),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
    })
    if (confirmed) mutate(customer.id)
  }

  const { columns } = useCustomersTableColumns()
  const { actions } = useCustomersTableActions(handleDelete)

  if (isLoading) return <Spinner />

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-2xl font-semibold">{t('title')}</h3>
        {hasPermission(PERMISSIONS.ADD_CUSTOMER) && (
          <Button nativeButton={false} render={<Link to="/customers/create" />}>
            <Plus className="h-4 w-4" /> {t('create')}
          </Button>
        )}
      </div>

      <DataTable
        data={customers?.data ?? []}
        tableName={TABLE_NAME}
        total={customers?.total ?? 0}
        routerKey="/customers"
        filterComponent={TableSearch}
        filterComponentProps={{ label: t('filters.search') }}
        toolbarEnd={
          <CustomersFilters
            search={search}
            onChangeSearch={changeSearch}
            total={customers?.total ?? 0}
          />
        }
        columns={[...columns, actions]}
        defaultSort={CUSTOMERS_DEFAULT_SORT}
        sortableColumns={{
          createdAt: t('columns.createdAt'),
          id: t('columns.id'),
          name: t('columns.name'),
          orderCount: t('columns.orderCount'),
          spent: t('columns.spent'),
          lastOrderAt: t('columns.lastOrderAt'),
          country: t('columns.country'),
          city: t('columns.city'),
          birthDate: t('columns.birthDate'),
          updatedAt: t('columns.updatedAt'),
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText={t('empty')}
      />

      {confirmDeleteDialog}
    </div>
  )
}
