import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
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
import { ApiError } from '@/lib/api-client'
import { PERMISSIONS } from '@/lib/roles'
import { DataTable } from '../common/data-table'
import { Spinner } from '../common/spinner'
import { TableSearch } from '../common/table-search'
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
  const navigate = useNavigate()
  const apiErrorMessage = useApiErrorMessage()
  const search: DiscountsPageSearchType = useSearch({ strict: false })
  const { dialog, confirm } = useConfirmDialog()

  const {
    data: discounts,
    isLoading,
    error,
  } = useQuery(discountsQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns(TABLE_NAME, [
    'createdAt',
    'updatedAt',
  ])

  const changeSearch = (next: DiscountsPageSearchType) =>
    navigate({ to: '/discounts', search: next as never })

  // A 401 signs the user out in lib/api-client.ts
  useEffect(() => {
    if (error) {
      toast.error(t('toast.loadFailed', { message: apiErrorMessage(error) }))
    }
  }, [error])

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
    confirm({
      title: t('cannotDelete.title'),
      description: t('cannotDelete.description'),
      confirmText: t('common:dialog.ok'),
      hideCancel: true,
    })

  const { mutate: remove } = useMutation({
    mutationFn: deleteDiscount,
    onSuccess: () => {
      toast.success(t('toast.deleted'))
      // The last discount of a page leaves it empty
      const page = search._page ?? 1
      if (page > 1 && discounts?.data.length === 1) {
        changeSearch({ ...search, _page: page - 1 })
      }
    },
    onError: (err) => {
      // Its orders may all be cancelled, which do not count as uses
      if (err instanceof ApiError && err.code === 'has_orders') {
        sayWhyNot()
        return
      }
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(err) }))
    },
    onSettled: refresh,
  })

  const handleDelete = async (discount: Discount) => {
    if (discount.usedCount > 0) {
      await sayWhyNot()
      return
    }
    const confirmed = await confirm({
      title: t('delete.title'),
      description: (
        <>
          {t('delete.description')}
          <strong className="block font-semibold">{discount.code}</strong>
        </>
      ),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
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
        filterComponent={TableSearch}
        filterComponentProps={{ label: t('filters.search') }}
        toolbarEnd={
          <DiscountsFilters
            search={search}
            onChangeSearch={changeSearch}
            total={discounts?.total ?? 0}
          />
        }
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
