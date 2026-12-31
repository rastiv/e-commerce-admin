import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ORDER_STATUS_FILTERS,
  PAYMENT_METHODS,
  PAYMENT_STATUS_FILTERS,
} from 'shopdesk-shared/orders'
import { orderFiltersQueryOptions } from '@/api/orders'
import { useListLanguage } from '@/hooks/use-list-language'
import { amountOf } from '@/lib/price'
import { isISODate, parseISODate } from '@/lib/utils'
import { AmountFilter } from '../common/amount-filter'
import { DateFilter } from '../common/date-filter'
import { FilterSelect } from '../common/filter-select'
import { FiltersPanel } from '../common/filters-panel'
import {
  OrderStatusIcon,
  PaymentMethodIcon,
  PaymentStatusIcon,
} from './order-badges'
import type { OrdersPageSearchType } from '@/types/search'

const NO_FILTERS = {
  status: undefined,
  paymentStatus: undefined,
  paymentMethod: undefined,
  shippingMethodId: undefined,
  discountId: undefined,
  minTotal: undefined,
  maxTotal: undefined,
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
  const { t } = useTranslation('orders')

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
      <FilterSelect
        label={t('columns.status')}
        value={search.status}
        onChange={(status) => change({ status })}
        options={ORDER_STATUS_FILTERS.map((status) => ({
          value: status,
          label:
            status === 'completed' ? t('completed') : t(`statuses.${status}`),
          icon: <OrderStatusIcon status={status} />,
        }))}
      />
      <FilterSelect
        label={t('columns.payment')}
        value={search.paymentStatus}
        onChange={(paymentStatus) => change({ paymentStatus })}
        options={PAYMENT_STATUS_FILTERS.map((status) => ({
          value: status,
          label:
            status === 'refund_due'
              ? t('refundDue')
              : t(`paymentStatuses.${status}`),
          icon: <PaymentStatusIcon status={status} />,
        }))}
      />
      <LoadedFilters search={search} change={change} />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t('filters.period')}</span>
        <div className="grid grid-cols-2 gap-2">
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
      </div>
    </FiltersPanel>
  )
}

// The filters whose choices come from the API, loaded once the panel is open,
// and the payment method, which shares a line with the shipping method
function LoadedFilters({
  search,
  change,
}: {
  search: OrdersPageSearchType
  change: (changes: OrdersPageSearchType) => void
}) {
  const { t } = useTranslation('orders')
  const { data } = useQuery(orderFiltersQueryOptions(useListLanguage()))
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <FilterSelect
          label={t('filters.paymentMethod')}
          value={search.paymentMethod}
          onChange={(paymentMethod) => change({ paymentMethod })}
          options={PAYMENT_METHODS.map((method) => ({
            value: method,
            label: t(`paymentMethods.${method}`),
            icon: <PaymentMethodIcon method={method} />,
          }))}
        />
        <FilterSelect
          label={t('filters.shippingMethod')}
          value={search.shippingMethodId}
          onChange={(shippingMethodId) => change({ shippingMethodId })}
          options={(data?.shippingMethods ?? []).map(({ id, name }) => ({
            value: id,
            label: name,
          }))}
        />
      </div>
      <FilterSelect
        label={t('filters.discount')}
        value={search.discountId}
        onChange={(discountId) => change({ discountId })}
        options={(data?.discounts ?? []).map(({ id, code }) => ({
          value: id,
          label: code,
        }))}
      />
      <AmountFilter
        label={t('filters.total')}
        value={{
          min: amountOf(search.minTotal),
          max: amountOf(search.maxTotal),
        }}
        highest={data?.maxTotal ?? 0}
        onChange={({ min, max }) => change({ minTotal: min, maxTotal: max })}
      />
    </>
  )
}
