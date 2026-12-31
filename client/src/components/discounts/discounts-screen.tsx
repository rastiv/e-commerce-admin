import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  DISCOUNTS_DEFAULT_SORT,
  deleteDiscount,
  discountsQueryOptions,
  editDiscount,
} from '@/api/discounts'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { useListDelete } from '@/hooks/use-list-delete'
import { useLoadError } from '@/hooks/use-load-error'
import { ApiError } from '@/lib/api-client'
import { PERMISSIONS } from '@/lib/roles'
import { DataTable } from '../common/data-table'
import { Spinner } from '../common/spinner'
import { Button } from '../ui/button'
import { DiscountsFilters } from './discounts-filters'
import { useDiscountsTableActions } from './use-discounts-table-actions'
import { useDiscountsTableColumns } from './use-discounts-table-columns'
import type { Discount } from '@/types/discount'
import type { DiscountsPageSearchType } from '@/types/search'

const TABLE_NAME = 'discounts'

export function DiscountsScreen() {
  const { t } = useTranslation(['discounts', 'common'])
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const search: DiscountsPageSearchType = useSearch({ strict: false })
  const { dialog, confirmDelete, explain } = useConfirmDialog()

  const {
    data: discounts,
    isLoading,
    error,
  } = useQuery(discountsQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns(TABLE_NAME, [
    'createdAt',
    'updatedAt',
  ])

  useLoadError(error, (message) => t('toast.loadFailed', { message }))

  // Also after an error, such as a discount that someone else deleted
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['discounts'] })

  const { mutate: switchActive } = useMutation({
    mutationFn: ({ id, isActive }: Discount) =>
      editDiscount(id, { isActive: !isActive }),
    onSuccess: () => toast.success(t('toast.updated')),
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
    onSettled: refresh,
  })

  const sayWhyNot = () =>
    explain(t('cannotDelete.title'), t('cannotDelete.description'))

  const remove = useListDelete({
    deleteItem: deleteDiscount,
    to: '/discounts',
    search,
    rowCount: discounts?.data.length,
    refresh: ['discounts'],
    deletedText: t('toast.deleted'),
    toFailedText: (message) => t('toast.deleteFailed', { message }),
    // Its orders may all be cancelled, which do not count as uses
    onRefused: (err) => {
      if (!(err instanceof ApiError) || err.code !== 'has_orders') return false
      sayWhyNot()
      return true
    },
  })

  const handleDelete = async (discount: Discount) => {
    if (discount.usedCount > 0) {
      await sayWhyNot()
      return
    }
    const confirmed = await confirmDelete({
      title: t('delete.title'),
      description: t('delete.description'),
      name: discount.code,
    })
    if (confirmed) remove(discount.id)
  }

  const { columns } = useDiscountsTableColumns()
  const { actions } = useDiscountsTableActions({
    onSwitch: switchActive,
    onDelete: handleDelete,
  })

  if (isLoading) return <Spinner />

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-2xl font-semibold">{t('title')}</h3>
        {hasPermission(PERMISSIONS.ADD_DISCOUNT) && (
          <Button nativeButton={false} render={<Link to="/discounts/create" />}>
            <Plus className="h-4 w-4" /> {t('create')}
          </Button>
        )}
      </div>

      <DataTable
        data={discounts?.data ?? []}
        tableName={TABLE_NAME}
        total={discounts?.total ?? 0}
        routerKey="/discounts"
        filterComponent={DiscountsFilters}
        columns={[...columns, actions]}
        defaultSort={DISCOUNTS_DEFAULT_SORT}
        sortableColumns={{
          createdAt: t('columns.createdAt'),
          code: t('columns.code'),
          startsAt: t('columns.startsAt'),
          endsAt: t('columns.endsAt'),
          usedCount: t('columns.usedCount'),
          revenue: t('columns.revenue'),
          updatedAt: t('columns.updatedAt'),
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText={t('empty')}
      />

      {dialog}
    </div>
  )
}
