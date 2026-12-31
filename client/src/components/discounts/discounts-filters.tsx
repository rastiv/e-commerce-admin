import { useTranslation } from 'react-i18next'
import { DISCOUNT_STATUSES } from 'shopdesk-shared/discounts'
import { FilterSelect } from '../common/filter-select'
import { TableSearch } from '../common/table-search'
import { DiscountStatusIcon } from './discount-badges'
import type { DiscountsPageSearchType } from '@/types/search'

type DiscountsFiltersProps = {
  search: DiscountsPageSearchType
  onChangeSearch: (search: DiscountsPageSearchType) => void
}

// The search with the only filter next to it, so it needs no panel
export function DiscountsFilters({
  search,
  onChangeSearch,
}: DiscountsFiltersProps) {
  const { t } = useTranslation('discounts')

  return (
    <div className="flex w-full gap-2 md:max-w-xl">
      <TableSearch
        label={t('filters.search')}
        search={search}
        onChangeSearch={onChangeSearch}
      />
      <FilterSelect
        inline
        className="w-36 shrink-0 md:w-44"
        label={t('columns.status')}
        value={search.status}
        // From the first page. An undefined value leaves the URL.
        onChange={(status) => onChangeSearch({ ...search, status, _page: 1 })}
        options={[...DISCOUNT_STATUSES].reverse().map((status) => ({
          value: status,
          label: t(`statuses.${status}`),
          icon: <DiscountStatusIcon status={status} />,
        }))}
      />
    </div>
  )
}
