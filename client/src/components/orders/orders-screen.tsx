import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  ORDERS_DEFAULT_SORT,
  deleteOrder,
  ordersQueryOptions,
} from '@/api/orders'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { useListDelete } from '@/hooks/use-list-delete'
import { useLoadError } from '@/hooks/use-load-error'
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
  const navigate = useNavigate()
  const search: OrdersPageSearchType = useSearch({ strict: false })
  const {
    dialog: confirmDeleteDialog,
    confirmDelete,
    explain,
  } = useConfirmDialog()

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

  useLoadError(error, (message) => t('toast.loadFailed', { message }))

  const remove = useListDelete({
    deleteItem: deleteOrder,
    to: '/orders',
    search,
    rowCount: orders?.data.length,
    refresh: ['orders'],
    deletedText: t('toast.deleted'),
    toFailedText: (message) => t('toast.deleteFailed', { message }),
  })

  const handleDelete = async (order: Order) => {
    // The API refuses it too. A dialog, as the reason needs reading, and there
    // is nothing to confirm.
    const isCancelled = order.status === 'cancelled'
    // A cancelled order is unpaid only if no money ever came in
    if (!isCancelled || order.paymentStatus !== 'unpaid') {
      await explain(
        t('cannotDelete'),
        t(
          isCancelled
            ? 'common:apiErrors.has_payments'
            : 'common:apiErrors.order_not_cancelled',
        ),
      )
      return
    }
    const confirmed = await confirmDelete({
      title: t('delete.title'),
      description: t('delete.description'),
      name: (
        <>
          {t('name', { id: order.id })}, {orderCustomer(order)}
        </>
      ),
    })
    if (confirmed) remove(order.id)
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
