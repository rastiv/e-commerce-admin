import { useTranslation } from 'react-i18next'
import { PAYMENT_EVENTS, PAYMENT_METHODS } from 'shopdesk-shared/orders'
import { FilterSelect } from '../common/filter-select'
import { TableSearch } from '../common/table-search'
import { PaymentMethodIcon } from '../orders/order-badges'
import { PaymentTypeIcon } from './payment-type-badge'
import type { PaymentsPageSearchType } from '@/types/search'

type PaymentsFiltersProps = {
  search: PaymentsPageSearchType
  onChangeSearch: (search: PaymentsPageSearchType) => void
}

// The search with both filters next to it, so they need no panel
export function PaymentsFilters({
  search,
  onChangeSearch,
}: PaymentsFiltersProps) {
  const { t } = useTranslation(['payments', 'orders'])
  // From the first page. An undefined value leaves the URL.
  const change = (changes: PaymentsPageSearchType) =>
    onChangeSearch({ ...search, ...changes, _page: 1 })

  return (
    <div className="grid w-full grid-cols-2 gap-2 md:flex md:max-w-2xl">
      <div className="col-span-2 md:flex-1">
        <TableSearch
          label={t('orders:filters.search')}
          search={search}
          onChangeSearch={onChangeSearch}
        />
      </div>
      <FilterSelect
        inline
        className="md:w-40"
        label={t('columns.type')}
        value={search.type}
        onChange={(type) => change({ type })}
        options={PAYMENT_EVENTS.map((type) => ({
          value: type,
          label: t(`types.${type}`),
          icon: <PaymentTypeIcon type={type} />,
        }))}
      />
      <FilterSelect
        inline
        className="md:w-44"
        label={t('columns.paymentMethod')}
        value={search.paymentMethod}
        onChange={(paymentMethod) => change({ paymentMethod })}
        options={PAYMENT_METHODS.map((method) => ({
          value: method,
          label: t(`orders:paymentMethods.${method}`),
          icon: <PaymentMethodIcon method={method} />,
        }))}
      />
    </div>
  )
}
