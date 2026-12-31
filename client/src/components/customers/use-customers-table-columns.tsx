import { Link } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { useIsMobile } from '@/hooks/use-mobile'
import { useMoney } from '@/hooks/use-money'
import { AMOUNT_COLUMN, TABLE_LINK } from '@/lib/table-features'
import { cn } from '@/lib/utils'
import { MobileRow } from '../common/mobile-row'
import { SegmentBadge, customerName, customerType } from './customer-badges'
import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Customer } from '@/types/customers'

const NONE = '–'

function CustomerNameCell({ customer }: { customer: Customer }) {
  const { t } = useTranslation('customers')
  const name = customerName(customer)
  return (
    <div className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
      <Link
        to="/customers/$customerId"
        params={{ customerId: String(customer.id) }}
        title={name}
        className={cn('max-w-full leading-5 md:truncate', TABLE_LINK)}
      >
        {name}
      </Link>
      <span
        title={customer.email}
        className="text-muted-foreground max-w-full text-xs break-all md:truncate"
      >
        {customer.email}
      </span>
      {!customer.isActive && (
        <span className="text-xs text-red-600 dark:text-red-400">
          {t('inactive')}
        </span>
      )}
    </div>
  )
}

export function useCustomersTableColumns(): {
  columns: Array<ColumnDef<AppTableFeatures, Customer>>
} {
  const { t } = useTranslation('customers')
  const { countryLabel, genderLabel } = useLabels()
  const { formatMomentDay, formatDateTime, formatISODate, formatNumber } =
    useFormat()
  const { formatMoney } = useMoney()
  const isMobile = useIsMobile()

  // The same values for the columns and for the opened row on a phone
  const details: Array<{
    id: string
    label: string
    cell: (customer: Customer) => ReactNode
    className?: string
  }> = [
    {
      id: 'type',
      label: t('columns.type'),
      cell: (customer) => t(customerType(customer)),
    },
    {
      id: 'segment',
      label: t('columns.segment'),
      cell: ({ segment }) => <SegmentBadge segment={segment} />,
    },
    {
      id: 'orderCount',
      label: t('columns.orderCount'),
      cell: ({ orderCount }) => formatNumber(orderCount),
      className: AMOUNT_COLUMN,
    },
    {
      id: 'spent',
      label: t('columns.spent'),
      cell: ({ spent }) => formatMoney(spent),
      className: AMOUNT_COLUMN,
    },
    {
      id: 'lastOrderAt',
      label: t('columns.lastOrderAt'),
      cell: ({ lastOrderAt }) =>
        lastOrderAt ? formatMomentDay(lastOrderAt) : NONE,
    },
    {
      id: 'consent',
      label: t('columns.consent'),
      cell: ({ marketingConsentAt }) =>
        marketingConsentAt ? (
          <span title={formatMomentDay(marketingConsentAt)}>
            <Check
              aria-hidden
              className="size-4 text-green-600 dark:text-green-400"
            />
            <span className="sr-only">{t('consent.yes')}</span>
          </span>
        ) : (
          <>
            <span aria-hidden>{NONE}</span>
            <span className="sr-only">{t('consent.no')}</span>
          </>
        ),
    },
    {
      id: 'country',
      label: t('columns.country'),
      cell: ({ country }) => (country ? countryLabel(country) : NONE),
    },
    {
      id: 'city',
      label: t('columns.city'),
      cell: ({ city }) => city || NONE,
    },
    {
      id: 'gender',
      label: t('columns.gender'),
      cell: ({ gender }) => (gender ? genderLabel(gender) : NONE),
    },
    {
      id: 'birthDate',
      label: t('columns.birthDate'),
      cell: ({ birthDate }) => (birthDate ? formatISODate(birthDate) : NONE),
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

  const columns: Array<ColumnDef<AppTableFeatures, Customer>> = [
    {
      id: 'id',
      header: () => <div className="pl-1">{t('columns.id')}</div>,
      cell: ({ row }) => <div className="pl-1">{row.original.id}</div>,
      enableHiding: false,
      meta: {
        headerClassName: 'w-12',
        cellClassName: 'w-12 max-md:align-top max-md:pt-2.5',
        columnName: t('columns.id'),
      },
    },
    {
      id: 'name',
      header: t('columns.name'),
      cell: ({ row: { original: customer } }) =>
        isMobile ? (
          <MobileRow
            name={customerName(customer)}
            // The segment already shows under the name
            details={details
              .filter(({ id }) => id !== 'segment')
              .map(({ label, cell }) => ({ label, value: cell(customer) }))}
          >
            <div className="flex min-w-0 flex-col items-start gap-2">
              <CustomerNameCell customer={customer} />
              <SegmentBadge segment={customer.segment} />
            </div>
          </MobileRow>
        ) : (
          <CustomerNameCell customer={customer} />
        ),
      enableHiding: false,
      meta: {
        // Takes the width the other columns leave, and no more, so a long
        // email is cut instead of widening the table
        cellClassName:
          'max-md:align-top max-md:pt-2.5 md:w-full md:max-w-0 md:min-w-44',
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
          }): ColumnDef<AppTableFeatures, Customer> => ({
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
