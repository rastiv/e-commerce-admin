import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { useFormat } from '@/hooks/use-format'
import { useIsMobile } from '@/hooks/use-mobile'
import { useMoney } from '@/hooks/use-money'
import { PERMISSIONS } from '@/lib/roles'
import { AMOUNT_COLUMN, TABLE_LINK } from '@/lib/table-features'
import { cn } from '@/lib/utils'
import { MobileRow } from '../common/mobile-row'
import { DiscountStatusBadge, useDiscountTexts } from './discount-badges'
import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Discount } from '@/types/discount'

function DiscountCodeCell({ discount }: { discount: Discount }) {
  const { hasPermission } = useAuth()
  const { code, description } = discount
  return (
    <div className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
      {hasPermission(PERMISSIONS.EDIT_DISCOUNT) ? (
        <Link
          to="/discounts/$discountId"
          params={{ discountId: String(discount.id) }}
          className={cn('max-w-full leading-5 break-all', TABLE_LINK)}
        >
          {code}
        </Link>
      ) : (
        <span className="max-w-full leading-5 break-all">{code}</span>
      )}
      {description && (
        <span
          title={description}
          className="text-muted-foreground max-w-full text-xs md:truncate"
        >
          {description}
        </span>
      )}
    </div>
  )
}

export function useDiscountsTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, Discount>>
} {
  const { t } = useTranslation(['discounts', 'customers'])
  const { formatDateTime } = useFormat()
  const { formatMoney } = useMoney()
  const { valueText, periodLines, usesText } = useDiscountTexts()
  const isMobile = useIsMobile()

  // A value, and below it what limits it
  const withNote = (value: string, note: string | false) => (
    <div className="flex flex-col gap-0.5">
      <span>{value}</span>
      {note && <span className="text-muted-foreground text-xs">{note}</span>}
    </div>
  )

  // The same values for the columns and for the opened row on a phone
  const details: Array<{
    id: string
    label: string
    cell: (discount: Discount) => ReactNode
    className?: string
  }> = [
    {
      id: 'status',
      label: t('columns.status'),
      cell: ({ status }) => <DiscountStatusBadge status={status} />,
    },
    {
      id: 'value',
      label: t('columns.value'),
      cell: (discount) =>
        withNote(
          valueText(discount),
          discount.minTotal !== null &&
            t('minTotal', { amount: formatMoney(discount.minTotal) }),
        ),
    },
    {
      id: 'segments',
      label: t('columns.segments'),
      cell: ({ segments, oncePerCustomer }) =>
        withNote(
          segments
            .map((segment) => t(`customers:segments.${segment}`))
            .join(', ') || t('everyone'),
          oncePerCustomer && t('oncePerCustomer'),
        ),
      className: 'whitespace-normal md:min-w-32',
    },
    {
      id: 'period',
      label: t('columns.period'),
      cell: (discount) =>
        periodLines(discount).map((line) => <div key={line}>{line}</div>),
    },
    {
      id: 'usedCount',
      label: t('columns.usedCount'),
      cell: usesText,
      className: AMOUNT_COLUMN,
    },
    {
      id: 'revenue',
      label: t('columns.revenue'),
      cell: ({ revenue }) => formatMoney(revenue),
      className: AMOUNT_COLUMN,
    },
    {
      id: 'createdAt',
      label: t('columns.createdAt'),
      cell: ({ createdAt }) => formatDateTime(createdAt),
    },
    {
      id: 'updatedAt',
      label: t('columns.updatedAt'),
      cell: ({ updatedAt }) => formatDateTime(updatedAt),
    },
  ]

  const columns: Array<ColumnDef<AppTableFeatures, Discount>> = [
    {
      id: 'code',
      header: () => <div className="pl-1">{t('columns.code')}</div>,
      cell: ({ row: { original: discount } }) =>
        isMobile ? (
          <MobileRow
            name={discount.code}
            // The status already shows under the code
            details={details
              .filter(({ id }) => id !== 'status')
              .map(({ label, cell }) => ({ label, value: cell(discount) }))}
          >
            <div className="flex min-w-0 flex-col items-start gap-2 pl-1">
              <DiscountCodeCell discount={discount} />
              <DiscountStatusBadge status={discount.status} />
            </div>
          </MobileRow>
        ) : (
          <div className="pl-1">
            <DiscountCodeCell discount={discount} />
          </div>
        ),
      enableHiding: false,
      meta: {
        // Takes the width the other columns leave, and no more, so a long
        // description is cut instead of widening the table
        cellClassName:
          'max-md:align-top max-md:pt-2.5 md:w-full md:max-w-0 md:min-w-44',
        columnName: t('columns.code'),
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
          }): ColumnDef<AppTableFeatures, Discount> => ({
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
