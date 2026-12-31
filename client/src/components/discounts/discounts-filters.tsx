import { useTranslation } from 'react-i18next'
import { DISCOUNT_STATUSES } from 'shopdesk-shared/discounts'
import { FilterSelect } from '../common/filter-select'
import { FiltersPanel } from '../common/filters-panel'
import { DiscountStatusIcon } from './discount-badges'
import type { DiscountsPageSearchType } from '@/types/search'

type DiscountsFiltersProps = {
  search: DiscountsPageSearchType
  onChangeSearch: (search: DiscountsPageSearchType) => void
  // How many discounts match
  total: number
}

export function DiscountsFilters({
  search,
  onChangeSearch,
  total,
}: DiscountsFiltersProps) {
  const { t } = useTranslation('discounts')

  // Every change starts from the first page. An undefined value leaves the
  // URL.
  const change = (status: DiscountsPageSearchType['status']) =>
    onChangeSearch({ ...search, status, _page: 1 })

  return (
    <FiltersPanel
      count={search.status === undefined ? 0 : 1}
      onClear={() => change(undefined)}
      showLabel={t('filters.show', { count: total })}
    >
      <FilterSelect
        label={t('columns.status')}
        value={search.status}
        onChange={change}
        options={[...DISCOUNT_STATUSES].reverse().map((status) => ({
          value: status,
          label: t(`statuses.${status}`),
          icon: <DiscountStatusIcon status={status} />,
        }))}
      />
    </FiltersPanel>
  )
}
