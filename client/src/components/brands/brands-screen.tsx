import { useQuery } from '@tanstack/react-query'
import { Link, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { brandsQueryOptions, deleteBrand } from '@/api/brands'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { useListDelete } from '@/hooks/use-list-delete'
import { useLoadError } from '@/hooks/use-load-error'
import { Button } from '../ui/button'
import { Spinner } from '../common/spinner'
import { DataTable } from '../common/data-table'
import { TableSearch } from '../common/table-search'
import { useBrandsTableColumns } from './use-brands-table-columns'
import { useBrandsTableActions } from './use-brands-table-actions'
import type { BrandsPageSearchType } from '@/types/search'

export function BrandsScreen() {
  const { t } = useTranslation(['brands', 'common'])
  const { hasPermission } = useAuth()
  const search: BrandsPageSearchType = useSearch({ strict: false })

  const { dialog: confirmDeleteDialog, confirmDelete } = useConfirmDialog()

  const {
    data: brands,
    isLoading,
    error,
  } = useQuery(brandsQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns('brands', [
    'createdAt',
    'updatedAt',
  ])

  useLoadError(error, (message) => t('toast.loadFailed', { message }))

  const remove = useListDelete({
    deleteItem: deleteBrand,
    to: '/brands',
    search,
    rowCount: brands?.data.length,
    refresh: ['brands'],
    deletedText: t('toast.deleted'),
    toFailedText: (message) => t('toast.deleteFailed', { message }),
  })

  const handleDelete = async (brandId: number, name: string) => {
    const confirmed = await confirmDelete({
      title: t('delete.title'),
      description: t('delete.description'),
      name: name,
    })
    if (confirmed) remove(brandId)
  }

  const { columns } = useBrandsTableColumns()
  const { actions } = useBrandsTableActions(handleDelete)
  const allColumns = actions ? [...columns, actions] : columns

  if (isLoading) {
    return <Spinner />
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-semibold">{t('title')}</h3>
        {hasPermission(PERMISSIONS.ADD_BRAND) && (
          <Link to="/brands/create">
            <Button>
              <Plus className="h-4 w-4" /> {t('create')}
            </Button>
          </Link>
        )}
      </div>

      <DataTable
        data={brands?.data || []}
        tableName="brands"
        total={brands?.total ?? 0}
        routerKey="/brands"
        columns={allColumns}
        sortableColumns={{
          id: t('columns.id'),
          name: t('columns.name'),
          url: t('columns.url'),
          createdAt: t('columns.createdAt'),
          updatedAt: t('columns.updatedAt'),
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText={t('empty')}
        filterComponent={TableSearch}
        filterComponentProps={{ label: t('filters.search') }}
      />

      {confirmDeleteDialog}
    </div>
  )
}
