import { useTranslation } from 'react-i18next'
import {
  ACCOUNTING_PERIODS,
  accountingDays,
  accountingPeriodOf,
} from '@/lib/accounting-periods'
import { isISODate, parseISODate } from '@/lib/utils'
import { DateFilter } from '../common/date-filter'
import { FilterSelect } from '../common/filter-select'
import type { PaymentsPageSearchType } from '@/types/search'

type Days = Pick<PaymentsPageSearchType, 'from' | 'to'>

// A month or a quarter in one choice, or any two days. It is above the
// figures, as they are for this period.
export function PaymentsPeriod({
  search,
  onChange,
}: {
  search: PaymentsPageSearchType
  onChange: (days: Days) => void
}) {
  const { t } = useTranslation('payments')
  const from = isISODate(search.from) ? search.from : undefined
  const to = isISODate(search.to) ? search.to : undefined

  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-[13rem_11rem_11rem]">
      <FilterSelect
        inline
        className="col-span-2 md:col-span-1"
        label={t('filters.period')}
        value={accountingPeriodOf(from, to)}
        onChange={(period) =>
          onChange(
            period
              ? accountingDays(period)
              : { from: undefined, to: undefined },
          )
        }
        options={ACCOUNTING_PERIODS.map((period) => ({
          value: period,
          label: t(`periods.${period}`),
        }))}
      />
      <DateFilter
        label={t('filters.from')}
        value={from}
        onChange={(day) => onChange({ from: day, to })}
        disabled={to ? { after: parseISODate(to) } : undefined}
      />
      <DateFilter
        label={t('filters.to')}
        value={to}
        onChange={(day) => onChange({ from, to: day })}
        disabled={from ? { before: parseISODate(from) } : undefined}
      />
    </div>
  )
}
