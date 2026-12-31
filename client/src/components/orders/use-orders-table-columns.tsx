import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { useFormat } from '@/hooks/use-format'
import { useIsMobile } from '@/hooks/use-mobile'
import { useMoneyIn } from '@/hooks/use-money'
import { PERMISSIONS } from '@/lib/roles'
import { AMOUNT_COLUMN, TABLE_LINK } from '@/lib/table-features'
import { cn } from '@/lib/utils'
import { MobileRow } from '../common/mobile-row'
import { OrderPaymentBadge, OrderStatusBadge } from './order-badges'
import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Order } from '@/types/order'

export const orderCustomer = ({
  firstName,
  lastName,
}: Pick<Order, 'firstName' | 'lastName'>) => `${firstName} ${lastName}`

// The name leads to the customer, for a role that may open one
export function OrderCustomer({
  order,
}: {
  order: Pick<Order, 'customerId' | 'firstName' | 'lastName'>
}) {
  const { hasPermission } = useAuth()
  const name = orderCustomer(order)
  const className = 'max-w-full leading-5 md:truncate'
  return (
    <div className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
      {hasPermission(PERMISSIONS.VIEW_CUSTOMERS) ? (
        <Link
          to="/customers/$customerId"
          params={{ customerId: String(order.customerId) }}
          title={name}
          className={cn(className, TABLE_LINK)}
        >
          {name}
        </Link>
      ) : (
        <span title={name} className={className}>
          {name}
        </span>
      )}
    </div>
  )
}

// In the order's own currency, which may no longer be the shop's. Below it,
// what is left to settle, unless it is simply the whole amount.
function OrderTotal({ order }: { order: Order }) {
  const { t } = useTranslation('orders')
  const formatMoney = useMoneyIn(order.currency)
  const { total, balance } = order
  return (
    <div className="flex flex-col gap-0.5">
      <span className="leading-5">{formatMoney(total)}</span>
      {balance !== 0 && balance !== total && (
        <span className="text-xs text-amber-700 dark:text-amber-400">
          {t(balance > 0 ? 'toPay' : 'toRefund', {
            amount: formatMoney(Math.abs(balance)),
          })}
        </span>
      )}
    </div>
  )
}

export function useOrdersTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, Order>>
} {
  const { t } = useTranslation('orders')
  const { formatDateTime, formatNumber } = useFormat()
  const isMobile = useIsMobile()

  // The same values for the columns and for the opened row on a phone
  const details: Array<{
    id: string
    label: string
    cell: (order: Order) => ReactNode
    className?: string
  }> = [
    {
      id: 'createdAt',
      label: t('columns.createdAt'),
      cell: (order) => formatDateTime(order.createdAt),
    },
    {
      id: 'updatedAt',
      label: t('columns.updatedAt'),
      cell: (order) => formatDateTime(order.updatedAt),
    },
    {
      id: 'status',
      label: t('columns.status'),
      cell: (order) => <OrderStatusBadge order={order} />,
    },
    {
      id: 'payment',
      label: t('columns.payment'),
      cell: (order) => <OrderPaymentBadge order={order} />,
    },
    {
      id: 'paymentMethod',
      label: t('columns.paymentMethod'),
      cell: (order) => t(`paymentMethods.${order.paymentMethod}`),
    },
    {
      id: 'itemCount',
      label: t('columns.itemCount'),
      cell: (order) => formatNumber(order.itemCount),
    },
    {
      id: 'total',
      label: t('columns.total'),
      cell: (order) => <OrderTotal order={order} />,
      className: AMOUNT_COLUMN,
    },
  ]

  const columns: Array<ColumnDef<AppTableFeatures, Order>> = [
    {
      id: 'id',
      header: () => <div className="pl-1">{t('columns.id')}</div>,
      cell: ({ row: { original: order } }) => (
        <Link
          to="/orders/$orderId"
          params={{ orderId: String(order.id) }}
          aria-label={t('name', { id: order.id })}
          className={cn('pl-1', TABLE_LINK)}
        >
          {order.id}
        </Link>
      ),
      enableHiding: false,
      meta: {
        headerClassName: 'w-14',
        cellClassName: 'w-14 max-md:align-top max-md:pt-2.5',
        columnName: t('columns.id'),
      },
    },
    {
      id: 'customer',
      header: t('columns.customer'),
      cell: ({ row: { original: order } }) =>
        isMobile ? (
          <MobileRow
            name={t('name', { id: order.id })}
            // The status already shows under the name
            details={details
              .filter(({ id }) => id !== 'status')
              .map(({ label, cell }) => ({ label, value: cell(order) }))}
          >
            <div className="flex min-w-0 flex-col items-start gap-2">
              <OrderCustomer order={order} />
              <OrderStatusBadge order={order} />
            </div>
          </MobileRow>
        ) : (
          <OrderCustomer order={order} />
        ),
      enableHiding: false,
      meta: {
        // Takes the width the other columns leave, and no more, so a long
        // name is cut instead of widening the table
        cellClassName:
          'max-md:align-top max-md:pt-2.5 md:w-full md:max-w-0 md:min-w-44',
        columnName: t('columns.customer'),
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
          }): ColumnDef<AppTableFeatures, Order> => ({
            id,
            header: label,
            cell: ({ row }) => cell(row.original),
            meta: {
              headerClassName: className,
              cellClassName: className,
              columnName: label,
            },
          }),
        )),
  ]

  return { columns }
}
