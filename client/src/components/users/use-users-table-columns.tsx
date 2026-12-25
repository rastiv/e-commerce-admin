import { Ban, Check, ChevronDown } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useIsMobile } from '@/hooks/use-mobile'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { Avatar } from '../common/avatar'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import type { UsersList } from '@/types/user'
import type { AppTableFeatures } from '@/lib/table-features'
import type { ColumnDef, Row } from '@tanstack/react-table'

function ColumnNameDesktop({ row }: { row: Row<AppTableFeatures, UsersList> }) {
  const { hasPermission } = useAuth()
  const { id, firstName, lastName, email, avatar, avatarFallback, isDefault } =
    row.original

  return (
    <div className="flex gap-2 items-center">
      <Avatar name={avatar as string} size="sm" fallback={avatarFallback} />
      <div className="flex flex-col items-start mt-1 gap-0.5">
        {isDefault || !hasPermission(PERMISSIONS.EDIT_USER) ? (
          <span className="leading-3.5">{`${firstName} ${lastName}`}</span>
        ) : (
          <Link
            to="/users/$userId"
            params={{ userId: id.toString() }}
            className="leading-3.5 underline"
          >
            {`${firstName} ${lastName}`}
          </Link>
        )}
        <div className="text-xs text-neutral-400">{email}</div>
      </div>
    </div>
  )
}

function ColumnNameMobile({ row }: { row: Row<AppTableFeatures, UsersList> }) {
  const [expand, setExpand] = useState(false)
  const { email, role, isActive, createdAt, updatedAt } = row.original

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
        <div className="font-medium">Role:</div>
        <div className="capitalize">{role}</div>
        <div className="font-medium">Status:</div>
        {isActive && <div className="text-green-500">Active</div>}
        {!isActive && <div className="text-red-500">Disabled</div>}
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

export function useUsersTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, UsersList>>
} {
  const isMobile = useIsMobile()

  const baseColumns: Array<ColumnDef<AppTableFeatures, UsersList>> = [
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

  const desktopColumns: Array<ColumnDef<AppTableFeatures, UsersList>> = [
    {
      accessorKey: 'role',
      header: 'Role',
      cell: ({ row }) => (
        <div className="capitalize">{row.getValue('role')}</div>
      ),
      meta: {
        columnName: 'Role',
      },
    },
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
