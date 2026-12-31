import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { brandsQueryOptions, deleteBrand } from '@/api/brands'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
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
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const apiErrorMessage = useApiErrorMessage()
  const search: BrandsPageSearchType = useSearch({ strict: false })

  const { dialog: confirmDeleteDialog, confirm } = useConfirmDialog()

  const {
    data: brands,
    isLoading,
    error,
  } = useQuery(brandsQueryOptions(search))

  const { get: getExcludedColumns } = useExcludedTableColumns('brands', [
    'createdAt',
    'updatedAt',
  ])

  // A 401 signs the user out in lib/api-client.ts
  useEffect(() => {
    if (error) {
      toast.error(t('toast.loadFailed', { message: apiErrorMessage(error) }))
    }
  }, [error])

  const { mutate } = useMutation({
    mutationFn: deleteBrand,
    onSuccess: () => {
      toast.success(t('toast.deleted'))
      // The last brand of a page leaves it empty
      const page = search._page ?? 1
      if (page > 1 && brands?.data.length === 1) {
        navigate({
          to: '/brands',
          search: { ...search, _page: page - 1 } as never,
        })
      }
    },
    onError: (err) => {
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(err) }))
    },
    // Also after an error, such as a brand that someone else deleted
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['brands'] }),
  })

  const handleDelete = async (brandId: number, name: string) => {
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
      mutate(brandId)
    }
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
