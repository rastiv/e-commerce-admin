import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Ban, Check, ChevronDown, Image } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { useMoney } from '@/hooks/use-money'
import { useIsMobile } from '@/hooks/use-mobile'
import { PERMISSIONS } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { ProductOptions, ProductSku, ProductStock } from './product-variants'
import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Product } from '@/types/product'

// The main image. The name next to it says what it shows, so it is not read
// out.
function ProductThumbnail({ product }: { product: Product }) {
  const image = product.images.at(0)
  return image ? (
    <img
      src={image.url}
      alt=""
      loading="lazy"
      className="bg-muted size-10 shrink-0 rounded-md border object-contain"
    />
  ) : (
    <span className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-md border">
      <Image aria-hidden className="size-4 opacity-50" />
    </span>
  )
}

// In the table each text keeps to one line, and its title shows the whole of
// it. A phone has no pointer to show a title with, so there it wraps. The name
// leads to the form, for a role that may edit.
function ProductName({ product }: { product: Product }) {
  const { hasPermission } = useAuth()
  const className = 'max-w-full leading-5 md:truncate'
  return (
    <div className="flex min-w-0 items-start gap-3">
      <ProductThumbnail product={product} />
      <div className="flex min-w-0 flex-col items-start gap-1 whitespace-normal">
        {hasPermission(PERMISSIONS.EDIT_PRODUCT) ? (
          <Link
            to="/products/$productId"
            params={{ productId: String(product.id) }}
            title={product.name}
            className={cn(className, 'hover:underline')}
          >
            {product.name}
          </Link>
        ) : (
          <span title={product.name} className={className}>
            {product.name}
          </span>
        )}
        <span className="text-muted-foreground text-xs">
          {product.brand.name}
        </span>
      </div>
    </div>
  )
}

function ProductCategories({ product }: { product: Product }) {
  const subcategories = product.subcategories.map(({ name }) => name).join(', ')
  return (
    <div className="flex flex-col gap-0.5 whitespace-normal md:max-w-40">
      <span title={product.category.name} className="md:truncate">
        {product.category.name}
      </span>
      {subcategories && (
        <span
          title={subcategories}
          className="text-muted-foreground text-xs md:truncate"
        >
          {subcategories}
        </span>
      )}
    </div>
  )
}

function ProductStatus({ product }: { product: Product }) {
  const { t } = useTranslation('products')
  return (
    <Badge variant="outline" className="text-muted-foreground pl-1">
      {product.isActive ? (
        <Check className="text-green-600 dark:text-green-400" />
      ) : (
        <Ban className="text-red-600 dark:text-red-400" />
      )}
      {t(product.isActive ? 'status.active' : 'status.inactive')}
    </Badge>
  )
}

// On a phone a row shows the name, and the rest below it once opened
function ProductMobile({
  product,
  details,
}: {
  product: Product
  details: Array<{ label: string; value: ReactNode }>
}) {
  const { t } = useTranslation('products')
  const [expand, setExpand] = useState(false)

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <ProductName product={product} />
        <Button
          variant="ghost"
          size="icon"
          type="button"
          // Level with the first line of the name, as the actions are
          className="-mt-1.5 size-8"
          aria-expanded={expand}
          onClick={() => setExpand(!expand)}
        >
          <ChevronDown
            className={cn('h-4 w-4', expand ? 'rotate-180' : 'rotate-0')}
          />
          <span className="sr-only">
            {t('actions.details', { name: product.name })}
          </span>
        </Button>
      </div>
      {expand && (
        <dl className="grid grid-cols-[100px_1fr] items-start gap-x-2 gap-y-1.5 py-2 text-sm whitespace-normal">
          {details.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground font-medium">{label}:</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

export function useProductsTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, Product>>
} {
  const { t } = useTranslation('products')
  const { audienceLabel } = useLabels()
  const { formatDateTime } = useFormat()
  const { formatMoney } = useMoney()
  const isMobile = useIsMobile()

  // The same values for the columns and for the opened row on a phone
  const details: Array<{
    id: string
    label: string
    cell: (product: Product) => ReactNode
    className?: string
  }> = [
    {
      id: 'category',
      label: t('columns.category'),
      cell: (product) => <ProductCategories product={product} />,
    },
    {
      id: 'sku',
      label: t('columns.sku'),
      cell: (product) => <ProductSku product={product} />,
    },
    {
      id: 'audience',
      label: t('columns.audience'),
      cell: (product) => audienceLabel(product.audience),
    },
    {
      id: 'variants',
      label: t('columns.variants'),
      cell: (product) => <ProductOptions product={product} />,
    },
    {
      id: 'price',
      label: t('columns.price'),
      // Stored in cents
      cell: (product) => formatMoney(product.price),
    },
    {
      id: 'stock',
      label: t('columns.stock'),
      cell: (product) => <ProductStock product={product} />,
    },
    {
      id: 'status',
      label: t('columns.status'),
      cell: (product) => <ProductStatus product={product} />,
    },
    {
      id: 'createdAt',
      label: t('columns.createdAt'),
      cell: (product) => formatDateTime(product.createdAt),
    },
    {
      id: 'updatedAt',
      label: t('columns.updatedAt'),
      cell: (product) => formatDateTime(product.updatedAt),
    },
  ]

  const columns: Array<ColumnDef<AppTableFeatures, Product>> = [
    {
      id: 'id',
      header: () => <div className="pl-1">{t('columns.id')}</div>,
      // As high as the picture next to it, so it is level with its middle, also
      // when a row is opened on a phone
      cell: ({ row }) => (
        <div className="flex h-10 items-center pl-1">{row.original.id}</div>
      ),
      enableHiding: false,
      meta: {
        headerClassName: 'w-11',
        cellClassName: 'w-11 align-top pt-2.5',
        columnName: t('columns.id'),
      },
    },
    {
      id: 'name',
      header: t('columns.name'),
      cell: ({ row: { original: product } }) =>
        isMobile ? (
          <ProductMobile
            product={product}
            details={details.map(({ label, cell }) => ({
              label,
              value: cell(product),
            }))}
          />
        ) : (
          <ProductName product={product} />
        ),
      enableHiding: false,
      meta: {
        // Takes the width the other columns leave, and no more, so a long
        // name is cut instead of widening the table
        cellClassName: 'align-top pt-2.5 md:w-full md:max-w-0 md:min-w-56',
        columnName: t('columns.name'),
      },
    },
    ...(isMobile
      ? []
      : details.map(
          ({
            id,
            label,
            cell,
            className,
          }): ColumnDef<AppTableFeatures, Product> => ({
            id,
            header: label,
            cell: ({ row }) => cell(row.original),
            meta: {
              cellClassName: cn('align-top pt-2.5', className),
              columnName: label,
            },
          }),
        )),
  ]

  return { columns }
}
