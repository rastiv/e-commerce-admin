import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { deleteProduct, productsQueryOptions } from '@/api/products'
import { useAuth } from '@/context/auth-context'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { useListDelete } from '@/hooks/use-list-delete'
import { useLoadError } from '@/hooks/use-load-error'
import { useListLanguage } from '@/hooks/use-list-language'
import { PERMISSIONS } from '@/lib/roles'
import { Button } from '../ui/button'
import { DataTable } from '../common/data-table'
import { Spinner } from '../common/spinner'
import { TableSearch } from '../common/table-search'
import { ProductsFilters } from './products-filters'
import { useProductsTableActions } from './use-products-table-actions'
import { useProductsTableColumns } from './use-products-table-columns'
import type { Product } from '@/types/product'
import type { ProductsPageSearchType } from '@/types/search'

// Another name than before, as the columns changed: a saved choice of the old
// ones would show the brand to those who never chose it
const TABLE_NAME = 'products-2'

export function ProductsScreen() {
  const { t } = useTranslation(['products', 'common'])
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const lang = useListLanguage()
  const search: ProductsPageSearchType = useSearch({ strict: false })
  const { dialog: confirmDeleteDialog, confirmDelete } = useConfirmDialog()

  const {
    data: products,
    isLoading,
    error,
  } = useQuery(productsQueryOptions(search, lang))

  const { get: getExcludedColumns } = useExcludedTableColumns(TABLE_NAME, [
    'brand',
    'audience',
    'createdAt',
    'updatedAt',
  ])

  const changeSearch = (next: ProductsPageSearchType) =>
    navigate({ to: '/products', search: next as never })

  useLoadError(error, (message) => t('toast.loadFailed', { message }))

  // A language counts its translations, so that list changes too
  const remove = useListDelete({
    deleteItem: deleteProduct,
    to: '/products',
    search,
    rowCount: products?.data.length,
    refresh: ['products', 'languages'],
    deletedText: t('toast.deleted'),
    toFailedText: (message) => t('toast.deleteFailed', { message }),
  })

  const handleDelete = async (product: Product) => {
    const confirmed = await confirmDelete({
      title: t('delete.title'),
      description: t('delete.description'),
      name: product.name,
    })
    if (confirmed) remove(product.id)
  }

  const { columns } = useProductsTableColumns()
  const { actions } = useProductsTableActions(handleDelete)

  if (isLoading) return <Spinner />

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-2xl font-semibold">{t('title')}</h3>
        {hasPermission(PERMISSIONS.ADD_PRODUCT) && (
          <Button nativeButton={false} render={<Link to="/products/create" />}>
            <Plus /> {t('create')}
          </Button>
        )}
      </div>

      <DataTable
        data={products?.data ?? []}
        tableName={TABLE_NAME}
        total={products?.total ?? 0}
        routerKey="/products"
        filterComponent={TableSearch}
        filterComponentProps={{ label: t('filters.search') }}
        toolbarEnd={
          <ProductsFilters
            search={search}
            onChangeSearch={changeSearch}
            total={products?.total ?? 0}
          />
        }
        columns={actions ? [...columns, actions] : columns}
        sortableColumns={{
          id: t('columns.id'),
          name: t('columns.name'),
          brand: t('columns.brand'),
          price: t('columns.price'),
          stock: t('columns.stock'),
          createdAt: t('columns.createdAt'),
          updatedAt: t('columns.updatedAt'),
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText={t('empty')}
      />

      {confirmDeleteDialog}
    </div>
  )
}
