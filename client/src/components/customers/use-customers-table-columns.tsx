import { Ban, Check, ChevronDown } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useIsMobile } from '@/hooks/use-mobile'
import { COUNTIRES } from '@/lib/countries'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { cn } from '@/lib/utils'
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
        <div className="font-medium">Email:</div>
        <div className="overflow-hidden text-ellipsis">{email}</div>
        <div className="font-medium">Status:</div>
        {isActive && <div className="text-green-500">Active</div>}
        {!isActive && <div className="text-red-500">Disabled</div>}
        <div className="font-medium">Gender:</div>
        <div className="capitalize">{gender}</div>
        <div className="font-medium">Counntry:</div>
        <div className="capitalize">{COUNTIRES[String(country)]}</div>
        <div className="font-medium">City:</div>
        <div className="capitalize">{city}</div>
        <div className="font-medium">Birth date:</div>
        <div className="capitalize">{birthDate}</div>
        <div className="font-medium">Created at:</div>
        <div>
          {createdAt instanceof Date ? createdAt.toLocaleString() : createdAt}
        </div>
        <div className="font-medium">Updtaed at:</div>
        <div>
          {updatedAt instanceof Date ? updatedAt.toLocaleString() : updatedAt}
        </div>
      </div>
    </div>
  )
}

export function useCustomersTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, CustomersList>>
} {
  const isMobile = useIsMobile()

  const baseColumns: Array<ColumnDef<AppTableFeatures, CustomersList>> = [
    {
      accessorKey: 'id',
      header: () => <div className="pl-1">Id</div>,
      cell: ({ row }) => <div className="pl-1">{row.getValue('id')}</div>,
      enableHiding: false,
      meta: {
        headerClassName: 'w-11',
        cellClassName: 'w-11 align-top pt-3.5',
        columnName: 'Id',
      },
    },
    {
      accessorKey: 'firstName',
      header: 'Name',
      cell: ({ row }) => {
        if (isMobile) {
          return <ColumnNameMobile row={row} />
        }
        return <ColumnNameDesktop row={row} />
      },
      enableHiding: false,
      meta: {
        columnName: 'Name',
      },
    },
  ]

  const desktopColumns: Array<ColumnDef<AppTableFeatures, CustomersList>> = [
    {
      accessorKey: 'isActive',
      header: 'Status',
      cell: ({ row }) =>
        row.getValue('isActive') ? (
          <Badge variant="outline" className="pl-1 text-muted-foreground">
            <Check className="text-green-600 dark:text-green-400" />
            Enabled
          </Badge>
        ) : (
          <Badge variant="outline" className="pl-1 text-muted-foreground">
            <Ban className="text-red-600 dark:text-red-400" />
            Disabled
          </Badge>
        ),
      meta: {
        columnName: 'Status',
      },
    },
    {
      accessorKey: 'gender',
      header: 'Gender',
      cell: ({ row }) => (
        <div className="capitalize">{row.getValue('gender')}</div>
      ),
      meta: {
        columnName: 'Gender',
      },
    },
    {
      accessorKey: 'country',
      header: 'Country',
      cell: ({ row }) => (
        <div>{COUNTIRES[String(row.getValue('country'))]}</div>
      ),
      meta: {
        columnName: 'Country',
      },
    },
    {
      accessorKey: 'city',
      header: 'City',
      cell: ({ row }) => <div>{row.getValue('city')}</div>,
      meta: {
        columnName: 'City',
      },
    },
    {
      accessorKey: 'birthDate',
      header: 'Birth date',
      cell: ({ row }) => <div>{row.getValue('birthDate')}</div>,
      meta: {
        columnName: 'Birth date',
      },
    },
    {
      accessorKey: 'createdAt',
      header: 'Created At',
      cell: ({ row }) => <div>{row.getValue('createdAt')}</div>,
      meta: {
        columnName: 'Created At',
      },
    },
    {
      accessorKey: 'updatedAt',
      header: 'Updated At',
      cell: ({ row }) => <div>{row.getValue('updatedAt')}</div>,
      meta: {
        columnName: 'Updated At',
      },
    },
  ]

  return { columns: [...baseColumns, ...(!isMobile ? desktopColumns : [])] }
}
