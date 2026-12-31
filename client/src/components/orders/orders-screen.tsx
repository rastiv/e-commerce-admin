import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ORDERS_DEFAULT_SORT,
  deleteOrder,
  ordersQueryOptions,
} from '@/api/orders'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { ordersOrigin } from '@/lib/orders-origin'
import { BackToButton } from '../common/back-button'
import { DataTable } from '../common/data-table'
import { Spinner } from '../common/spinner'
import { TableSearch } from '../common/table-search'
import { OrdersFilters } from './orders-filters'
import { useOrdersTableActions } from './use-orders-table-actions'
import {
  orderCustomer,
  useOrdersTableColumns,
} from './use-orders-table-columns'
import type { Order } from '@/types/order'
import type { OrdersPageSearchType } from '@/types/search'

// Another name than before the payment method got its own column: a saved
// choice of the old columns would show it to those who never chose it
const TABLE_NAME = 'orders-2'

export function OrdersScreen() {
  const { t } = useTranslation(['orders', 'common'])
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const apiErrorMessage = useApiErrorMessage()
  const search: OrdersPageSearchType = useSearch({ strict: false })
  const { dialog: confirmDeleteDialog, confirm } = useConfirmDialog()

  const {
    data: orders,
    isLoading,
    error,
  } = useQuery(ordersQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns(TABLE_NAME, [
    'updatedAt',
    'paymentMethod',
  ])

  const changeSearch = (next: OrdersPageSearchType) =>
    navigate({ to: '/orders', search: next as never })

  // A 401 signs the user out in lib/api-client.ts
  useEffect(() => {
    if (error) {
      toast.error(t('toast.loadFailed', { message: apiErrorMessage(error) }))
    }
  }, [error])

  const { mutate } = useMutation({
    mutationFn: deleteOrder,
    onSuccess: () => {
      toast.success(t('toast.deleted'))
      // The last order of a page leaves it empty
      const page = search._page ?? 1
      if (page > 1 && orders?.data.length === 1) {
        changeSearch({ ...search, _page: page - 1 })
      }
    },
    onError: (err) => {
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(err) }))
    },
    // Also after an error, such as an order that someone else deleted
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  })

  const handleDelete = async (order: Order) => {
    // The API refuses it too. A dialog, as the reason needs reading, and there
    // is nothing to confirm.
    const isCancelled = order.status === 'cancelled'
    // A cancelled order is unpaid only if no money ever came in
    if (!isCancelled || order.paymentStatus !== 'unpaid') {
      await confirm({
        title: t('cannotDelete'),
        description: t(
          isCancelled
            ? 'common:apiErrors.has_payments'
            : 'common:apiErrors.order_not_cancelled',
        ),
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
            {t('name', { id: order.id })}, {orderCustomer(order)}
          </strong>
        </>
      ),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
    })
    if (confirmed) mutate(order.id)
  }

  const { columns } = useOrdersTableColumns()
  const { actions } = useOrdersTableActions(handleDelete)

  if (isLoading) return <Spinner />

  // Set when a discount opened this list
  const origin = ordersOrigin(search.discountId)

  return (
    <div className="mx-auto max-w-6xl">
      {origin && (
        <div className="mb-4">
          <BackToButton href={origin} />
        </div>
      )}
      <h3 className="mb-6 text-2xl font-semibold">{t('title')}</h3>

      <DataTable
        data={orders?.data ?? []}
        tableName={TABLE_NAME}
        total={orders?.total ?? 0}
        routerKey="/orders"
        filterComponent={TableSearch}
        filterComponentProps={{ label: t('filters.search') }}
        toolbarEnd={
          <OrdersFilters
            search={search}
            onChangeSearch={changeSearch}
            total={orders?.total ?? 0}
          />
        }
        columns={[...columns, actions]}
        defaultSort={ORDERS_DEFAULT_SORT}
        sortableColumns={{
          createdAt: t('columns.createdAt'),
          id: t('columns.id'),
          customer: t('columns.customer'),
          status: t('columns.status'),
          paymentStatus: t('columns.payment'),
          total: t('columns.total'),
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText={t('empty')}
      />

      {confirmDeleteDialog}
    </div>
  )
}
