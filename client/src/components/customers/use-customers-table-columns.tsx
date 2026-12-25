import { Ban, Check, ChevronDown } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useIsMobile } from '@/hooks/use-mobile'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { useLabels } from '@/hooks/use-labels'
import { useFormat } from '@/hooks/use-format'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import type { CustomersList } from '@/types/customers'
import type { AppTableFeatures } from '@/lib/table-features'
import type { ColumnDef, Row } from '@tanstack/react-table'

function ColumnNameDesktop({
  row,
}: {
  row: Row<AppTableFeatures, CustomersList>
}) {
  const { hasPermission } = useAuth()
  const { id, firstName, lastName, email } = row.original

  return (
    <div className="flex flex-col items-start gap-0.5">
      {hasPermission(PERMISSIONS.EDIT_CUSTOMER) ? (
        <Link
          to="/customers/$customerId"
          params={{ customerId: id.toString() }}
          className="leading-3.5 underline"
        >
          {`${firstName} ${lastName}`}
        </Link>
      ) : (
        <div className="leading-3.5">{`${firstName} ${lastName}`}</div>
      )}

      <span className="text-xs text-neutral-400">{email}</span>
    </div>
  )
}

function ColumnNameMobile({
  row,
}: {
  row: Row<AppTableFeatures, CustomersList>
}) {
  const { t } = useTranslation('customers')
  const { countryLabel, genderLabel } = useLabels()
  const { formatDateTime, formatISODate } = useFormat()
  const [expand, setExpand] = useState(false)
  const {
    email,
    isActive,
    gender,
    country,
    city,
    birthDate,
    createdAt,
    updatedAt,
  } = row.original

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
          'grid-cols-[90px_1fr] gap-1 text-sm text-neutral-500 py-2',
          expand ? 'grid' : 'hidden',
        )}
      >
        <div className="font-medium">{t('columns.email')}:</div>
        <div className="overflow-hidden text-ellipsis">{email}</div>
        <div className="font-medium">{t('columns.status')}:</div>
        {isActive && (
          <div className="text-green-500">{t('status.enabled')}</div>
        )}
        {!isActive && (
          <div className="text-red-500">{t('status.disabled')}</div>
        )}
        <div className="font-medium">{t('columns.gender')}:</div>
        <div>{gender ? genderLabel(gender) : ''}</div>
        <div className="font-medium">{t('columns.country')}:</div>
        <div>{countryLabel(String(country))}</div>
        <div className="font-medium">{t('columns.city')}:</div>
        <div className="capitalize">{city}</div>
        <div className="font-medium">{t('columns.birthDate')}:</div>
        <div>{birthDate ? formatISODate(birthDate) : ''}</div>
        <div className="font-medium">{t('columns.createdAt')}:</div>
        <div>{formatDateTime(createdAt)}</div>
        <div className="font-medium">{t('columns.updatedAt')}:</div>
        <div>{formatDateTime(updatedAt)}</div>
      </div>
    </div>
  )
}

export function useCustomersTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, CustomersList>>
} {
  const { t } = useTranslation('customers')
  const { countryLabel, genderLabel } = useLabels()
  const { formatDateTime, formatISODate } = useFormat()
  const isMobile = useIsMobile()

  const baseColumns: Array<ColumnDef<AppTableFeatures, CustomersList>> = [
    {
      accessorKey: 'id',
      header: () => <div className="pl-1">{t('columns.id')}</div>,
      cell: ({ row }) => <div className="pl-1">{row.getValue('id')}</div>,
      enableHiding: false,
      meta: {
        headerClassName: 'w-11',
        cellClassName: 'w-11 align-top pt-3.5',
        columnName: t('columns.id'),
      },
    },
    {
      accessorKey: 'firstName',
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

  const desktopColumns: Array<ColumnDef<AppTableFeatures, CustomersList>> = [
    {
      accessorKey: 'isActive',
      header: t('columns.status'),
      cell: ({ row }) =>
        row.getValue('isActive') ? (
          <Badge variant="outline" className="pl-1 text-muted-foreground">
            <Check className="text-green-600 dark:text-green-400" />
            {t('status.enabled')}
          </Badge>
        ) : (
          <Badge variant="outline" className="pl-1 text-muted-foreground">
            <Ban className="text-red-600 dark:text-red-400" />
            {t('status.disabled')}
          </Badge>
        ),
      meta: {
        columnName: t('columns.status'),
      },
    },
    {
      accessorKey: 'gender',
      header: t('columns.gender'),
      cell: ({ row }) => {
        const gender = row.getValue<string | undefined>('gender')
        return <div>{gender ? genderLabel(gender) : ''}</div>
      },
      meta: {
        columnName: t('columns.gender'),
      },
    },
    {
      accessorKey: 'country',
      header: t('columns.country'),
      cell: ({ row }) => (
        <div>{countryLabel(String(row.getValue('country')))}</div>
      ),
      meta: {
        columnName: t('columns.country'),
      },
    },
    {
      accessorKey: 'city',
      header: t('columns.city'),
      cell: ({ row }) => <div>{row.getValue('city')}</div>,
      meta: {
        columnName: t('columns.city'),
      },
    },
    {
      accessorKey: 'birthDate',
      header: t('columns.birthDate'),
      cell: ({ row }) => {
        const { birthDate } = row.original
        return <div>{birthDate ? formatISODate(birthDate) : ''}</div>
      },
      meta: {
        columnName: t('columns.birthDate'),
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
