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
import { TABLE_LINK } from '@/lib/table-features'
import { Avatar } from '../common/avatar'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import type { UsersList } from '@/types/user'
import type { AppTableFeatures } from '@/lib/table-features'
import type { ColumnDef, Row } from '@tanstack/react-table'

function ColumnNameDesktop({ row }: { row: Row<AppTableFeatures, UsersList> }) {
  const { hasPermission } = useAuth()
  const { id, firstName, lastName, email, avatar, avatarFallback } =
    row.original

  return (
    <div className="flex gap-2 items-center">
      <Avatar name={avatar} size="sm" fallback={avatarFallback} />
      <div className="flex flex-col items-start mt-1 gap-0.5">
        {!hasPermission(PERMISSIONS.EDIT_USER) ? (
          <span className="leading-3.5">{`${firstName} ${lastName}`}</span>
        ) : (
          <Link
            to="/users/$userId"
            params={{ userId: id.toString() }}
            className={cn('leading-3.5', TABLE_LINK)}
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
  const { t } = useTranslation('users')
  const { roleLabel } = useLabels()
  const { formatDateTime } = useFormat()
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
        <div className="font-medium">{t('columns.email')}:</div>
        <div className="overflow-hidden text-ellipsis">{email}</div>
        <div className="font-medium">{t('columns.role')}:</div>
        <div>{roleLabel(role)}</div>
        <div className="font-medium">{t('columns.status')}:</div>
        {isActive && (
          <div className="text-green-500">{t('status.enabled')}</div>
        )}
        {!isActive && (
          <div className="text-red-500">{t('status.disabled')}</div>
        )}
        <div className="font-medium">{t('columns.createdAt')}:</div>
        <div>{formatDateTime(createdAt)}</div>
        <div className="font-medium">{t('columns.updatedAt')}:</div>
        <div>{formatDateTime(updatedAt)}</div>
      </div>
    </div>
  )
}

export function useUsersTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, UsersList>>
} {
  const { t } = useTranslation('users')
  const { roleLabel } = useLabels()
  const { formatDateTime } = useFormat()
  const isMobile = useIsMobile()

  const baseColumns: Array<ColumnDef<AppTableFeatures, UsersList>> = [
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

  const desktopColumns: Array<ColumnDef<AppTableFeatures, UsersList>> = [
    {
      accessorKey: 'role',
      header: t('columns.role'),
      cell: ({ row }) => <div>{roleLabel(row.getValue('role'))}</div>,
      meta: {
        columnName: t('columns.role'),
      },
    },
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
