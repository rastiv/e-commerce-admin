import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useIsMobile } from '@/hooks/use-mobile'
import { useFormat } from '@/hooks/use-format'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { TABLE_LINK } from '@/lib/table-features'
import { Button } from '../ui/button'
import type { BrandsList } from '@/types/brand'
import type { AppTableFeatures } from '@/lib/table-features'
import type { ColumnDef, Row } from '@tanstack/react-table'

function ColumnNameDesktop({
  row,
}: {
  row: Row<AppTableFeatures, BrandsList>
}) {
  const { hasPermission } = useAuth()
  const { id, name } = row.original

  if (hasPermission(PERMISSIONS.EDIT_BRAND)) {
    return (
      <Link
        to="/brands/$brandId"
        params={{ brandId: id.toString() }}
        className={cn('leading-3.5', TABLE_LINK)}
      >
        {name}
      </Link>
    )
  }
  return <div className="leading-3.5">{name}</div>
}

function ColumnNameMobile({ row }: { row: Row<AppTableFeatures, BrandsList> }) {
  const { t } = useTranslation('brands')
  const { formatDateTime } = useFormat()
  const [expand, setExpand] = useState(false)
  const { url, createdAt, updatedAt } = row.original

  return (
    <div className="flex flex-col">
      <div className="flex justify-between items-center">
        <ColumnNameDesktop row={row} />
        <Button
          variant="ghost"
          type="button"
          onClick={() => setExpand(!expand)}
        >
          <ChevronDown
            className={cn('h-4 w-4', expand ? 'rotate-180' : 'rotate-0')}
          />
        </Button>
      </div>
      <div
        className={cn(
          'grid-cols-[80px_1fr] gap-1 text-sm text-neutral-500 py-2',
          expand ? 'grid' : 'hidden',
        )}
      >
        <div className="font-medium">{t('columns.url')}:</div>
        <div className="overflow-hidden text-ellipsis">{url}</div>
        <div className="font-medium">{t('columns.createdAt')}:</div>
        <div>{formatDateTime(createdAt)}</div>
        <div className="font-medium">{t('columns.updatedAt')}:</div>
        <div>{formatDateTime(updatedAt)}</div>
      </div>
    </div>
  )
}

export function useBrandsTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, BrandsList>>
} {
  const { t } = useTranslation('brands')
  const { formatDateTime } = useFormat()
  const isMobile = useIsMobile()

  const baseColumns: Array<ColumnDef<AppTableFeatures, BrandsList>> = [
    {
      accessorKey: 'id',
      header: () => <div className="pl-1">{t('columns.id')}</div>,
      cell: ({ row }) => <div className="pl-1">{row.getValue('id')}</div>,
      enableHiding: false,
      meta: {
        headerClassName: 'w-11',
        cellClassName: 'w-11 max-md:align-top max-md:pt-3.5',
        columnName: t('columns.id'),
      },
    },
    {
      accessorKey: 'name',
      header: t('columns.name'),
      cell: ({ row }) => {
        if (isMobile) {
          return <ColumnNameMobile row={row} />
        }
        return <ColumnNameDesktop row={row} />
      },
      enableHiding: false,
      meta: {
        columnName: t('columns.name'),
      },
    },
  ]

  const desktopColumns: Array<ColumnDef<AppTableFeatures, BrandsList>> = [
    {
      accessorKey: 'url',
      header: t('columns.url'),
      cell: ({ row }) => <div>{row.getValue('url')}</div>,
      meta: {
        columnName: t('columns.url'),
      },
    },
    {
      accessorKey: 'createdAt',
      header: t('columns.createdAt'),
      cell: ({ row }) => <div>{formatDateTime(row.original.createdAt)}</div>,
      meta: {
        columnName: t('columns.createdAt'),
      },
    },
    {
      accessorKey: 'updatedAt',
      header: t('columns.updatedAt'),
      cell: ({ row }) => <div>{formatDateTime(row.original.updatedAt)}</div>,
      meta: {
        columnName: t('columns.updatedAt'),
      },
    },
  ]

  return { columns: [...baseColumns, ...(!isMobile ? desktopColumns : [])] }
}
