import { useTranslation } from 'react-i18next'
import { ORDER_STATUSES, PAYMENT_STATUSES } from 'shopdesk-shared/orders'
import {
  customerOptionQueryOptions,
  customerOptionsQueryOptions,
} from '@/api/customers'
import { isISODate, parseISODate } from '@/lib/utils'
import { DateFilter } from '../common/date-filter'
import { FilterToggles } from '../common/filter-toggles'
import { FiltersPanel } from '../common/filters-panel'
import { RemoteCombobox } from '../common/remote-combobox'
import type { OrdersPageSearchType } from '@/types/search'

const NO_FILTERS = {
  status: undefined,
  paymentStatus: undefined,
  customerId: undefined,
  from: undefined,
  to: undefined,
} satisfies OrdersPageSearchType

const FILTER_KEYS = Object.keys(NO_FILTERS) as Array<keyof typeof NO_FILTERS>

type OrdersFiltersProps = {
  search: OrdersPageSearchType
  onChangeSearch: (search: OrdersPageSearchType) => void
  // How many orders match
  total: number
}

export function OrdersFilters({
  search,
  onChangeSearch,
  total,
}: OrdersFiltersProps) {
  const { t } = useTranslation(['orders', 'common'])

  const from = isISODate(search.from) ? search.from : undefined
  const to = isISODate(search.to) ? search.to : undefined

  // Every change starts from the first page. An undefined value leaves the
  // URL.
  const change = (changes: OrdersPageSearchType) =>
    onChangeSearch({ ...search, ...changes, _page: 1 })

  return (
    <FiltersPanel
      count={FILTER_KEYS.filter((key) => search[key] !== undefined).length}
      onClear={() => change(NO_FILTERS)}
      showLabel={t('filters.show', { count: total })}
    >
      <FilterToggles
        label={t('columns.status')}
        value={search.status}
        onChange={(status) => change({ status })}
        options={ORDER_STATUSES.map((status) => ({
          value: status,
          label: t(`statuses.${status}`),
        }))}
      />
      <FilterToggles
        label={t('columns.payment')}
        value={search.paymentStatus}
        onChange={(paymentStatus) => change({ paymentStatus })}
        options={PAYMENT_STATUSES.map((status) => ({
          value: status,
          label: t(`paymentStatuses.${status}`),
        }))}
      />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t('filters.period')}</span>
        <DateFilter
          label={t('filters.from')}
          value={from}
          onChange={(day) => change({ from: day })}
          disabled={to ? { after: parseISODate(to) } : undefined}
        />
        <DateFilter
          label={t('filters.to')}
          value={to}
          onChange={(day) => change({ to: day })}
          disabled={from ? { before: parseISODate(from) } : undefined}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t('columns.customer')}</span>
        <RemoteCombobox
          label={t('columns.customer')}
          placeholder={t('common:table.all')}
          value={search.customerId}
          onChange={(customerId) => change({ customerId })}
          optionsQuery={customerOptionsQueryOptions}
          selectedQuery={customerOptionQueryOptions}
        />
      </div>
    </FiltersPanel>
  )
}
