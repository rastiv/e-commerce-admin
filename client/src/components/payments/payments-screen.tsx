import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Download } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { PAYMENTS_DEFAULT_SORT, paymentsQueryOptions } from '@/api/payments'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { DataTable } from '../common/data-table'
import { Spinner } from '../common/spinner'
import { Button } from '../ui/button'
import { PaymentsFilters } from './payments-filters'
import { PaymentsPeriod } from './payments-period'
import { PaymentsSummary } from './payments-summary'
import { useExportPayments } from './use-export-payments'
import { usePaymentsTableColumns } from './use-payments-table-columns'
import type { PaymentsPageSearchType } from '@/types/search'

const TABLE_NAME = 'payments'

// The journal of what was paid and given back over all the orders. It only
// shows: a payment is settled on the page of its order.
export function PaymentsScreen() {
  const { t } = useTranslation('payments')
  const navigate = useNavigate()
  const apiErrorMessage = useApiErrorMessage()
  const search: PaymentsPageSearchType = useSearch({ strict: false })
  const {
    data: payments,
    isLoading,
    error,
  } = useQuery(paymentsQueryOptions(search))
  const { get: getExcludedColumns } = useExcludedTableColumns(TABLE_NAME, [
    'vat',
  ])
  const { columns } = usePaymentsTableColumns()
  const { mutate: exportAll, isPending: isExporting } =
    useExportPayments(search)

  const changeSearch = (next: PaymentsPageSearchType) =>
    navigate({ to: '/payments', search: next as never })

  // A 401 signs the user out in lib/api-client.ts
  useEffect(() => {
    if (error) {
      toast.error(t('toast.loadFailed', { message: apiErrorMessage(error) }))
    }
  }, [error])

  if (isLoading) return <Spinner />

  return (
    <div className="mx-auto max-w-6xl">
      <h3 className="mb-6 text-2xl font-semibold">{t('title')}</h3>

      <div className="mb-6 flex flex-col gap-4">
        <div className="flex flex-col justify-between gap-2 md:flex-row">
          <PaymentsPeriod
            search={search}
            onChange={(days) => changeSearch({ ...search, ...days, _page: 1 })}
          />
          <Button
            variant="outline"
            disabled={isExporting || !payments?.total}
            onClick={() => exportAll()}
          >
            <Download />
            {t('export')}
          </Button>
        </div>
        <PaymentsSummary totals={payments?.totals ?? []} />
      </div>

      <DataTable
        data={payments?.data ?? []}
        tableName={TABLE_NAME}
        total={payments?.total ?? 0}
        routerKey="/payments"
        filterComponent={PaymentsFilters}
        columns={columns}
        defaultSort={PAYMENTS_DEFAULT_SORT}
        sortableColumns={{
          createdAt: t('columns.createdAt'),
          amount: t('columns.amount'),
        }}
        hiddenColumns={getExcludedColumns()}
        emptyText={t('empty')}
      />
    </div>
  )
}
