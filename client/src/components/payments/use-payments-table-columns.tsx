import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useFormat } from '@/hooks/use-format'
import { useIsMobile } from '@/hooks/use-mobile'
import { useMoneyIn } from '@/hooks/use-money'
import { AMOUNT_COLUMN, TABLE_LINK } from '@/lib/table-features'
import { cn } from '@/lib/utils'
import { MobileRow } from '../common/mobile-row'
import { OrderCustomer } from '../orders/use-orders-table-columns'
import { PaymentTypeBadge } from './payment-type-badge'
import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Payment } from '@/types/payment'

// Below 0 for a refund
export const signed = ({ type }: Payment, cents: number) =>
  type === 'refunded' ? -cents : cents

function PaymentMoney({ payment, cents }: { payment: Payment; cents: number }) {
  return useMoneyIn(payment.currency)(signed(payment, cents))
}

export function usePaymentsTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, Payment>>
} {
  const { t } = useTranslation(['payments', 'orders'])
  const { formatDateTime } = useFormat()
  const isMobile = useIsMobile()

  // The same values for the columns and for the opened row on a phone
  const details: Array<{
    id: string
    label: string
    cell: (payment: Payment) => ReactNode
    className?: string
  }> = [
    {
      id: 'createdAt',
      label: t('columns.createdAt'),
      cell: (payment) => formatDateTime(payment.createdAt),
    },
    {
      id: 'type',
      label: t('columns.type'),
      cell: (payment) => <PaymentTypeBadge type={payment.type} />,
    },
    {
      id: 'paymentMethod',
      label: t('columns.paymentMethod'),
      cell: (payment) => t(`orders:paymentMethods.${payment.paymentMethod}`),
    },
    {
      id: 'userName',
      label: t('columns.userName'),
      cell: (payment) => payment.userName ?? t('orders:events.byCustomer'),
    },
    {
      id: 'vat',
      label: t('columns.vat'),
      cell: (payment) => <PaymentMoney payment={payment} cents={payment.vat} />,
      className: AMOUNT_COLUMN,
    },
    {
      id: 'amount',
      label: t('columns.amount'),
      cell: (payment) => (
        <PaymentMoney payment={payment} cents={payment.amount} />
      ),
      className: AMOUNT_COLUMN,
    },
  ]

  const columns: Array<ColumnDef<AppTableFeatures, Payment>> = [
    {
      id: 'orderId',
      header: () => <div className="pl-1">{t('columns.order')}</div>,
      cell: ({ row: { original: payment } }) => (
        <Link
          to="/orders/$orderId"
          params={{ orderId: String(payment.orderId) }}
          aria-label={t('orders:name', { id: payment.orderId })}
          className={cn('pl-1', TABLE_LINK)}
        >
          {payment.orderId}
        </Link>
      ),
      enableHiding: false,
      meta: {
        headerClassName: 'w-20',
        cellClassName: 'w-20 max-md:align-top max-md:pt-2.5',
        columnName: t('columns.order'),
      },
    },
    {
      id: 'customer',
      header: t('columns.customer'),
      cell: ({ row: { original: payment } }) =>
        isMobile ? (
          <MobileRow
            name={t('orders:name', { id: payment.orderId })}
            // The type and the amount already show under the name
            details={details
              .filter(({ id }) => id !== 'type' && id !== 'amount')
              .map(({ label, cell }) => ({ label, value: cell(payment) }))}
          >
            <div className="flex min-w-0 flex-col items-start gap-2">
              <OrderCustomer order={payment} />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <PaymentTypeBadge type={payment.type} />
                <span className="font-medium tabular-nums">
                  <PaymentMoney payment={payment} cents={payment.amount} />
                </span>
              </div>
            </div>
          </MobileRow>
        ) : (
          <OrderCustomer order={payment} />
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
          }): ColumnDef<AppTableFeatures, Payment> => ({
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
