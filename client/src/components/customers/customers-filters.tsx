import { useTranslation } from 'react-i18next'
import { CUSTOMER_SEGMENTS, CUSTOMER_TYPES } from 'shopdesk-shared/customers'
import { useLabels } from '@/hooks/use-labels'
import { FilterSelect } from '../common/filter-select'
import { FiltersPanel } from '../common/filters-panel'
import { SegmentIcon } from './customer-badges'
import type { CustomersPageSearchType } from '@/types/search'

const NO_FILTERS = {
  segment: undefined,
  type: undefined,
  marketingConsent: undefined,
  gender: undefined,
} satisfies CustomersPageSearchType

const FILTER_KEYS = Object.keys(NO_FILTERS) as Array<keyof typeof NO_FILTERS>
const GENDERS = ['male', 'female'] as const

type CustomersFiltersProps = {
  search: CustomersPageSearchType
  onChangeSearch: (search: CustomersPageSearchType) => void
  // How many customers match
  total: number
}

export function CustomersFilters({
  search,
  onChangeSearch,
  total,
}: CustomersFiltersProps) {
  const { t } = useTranslation('customers')
  const { genderLabel } = useLabels()
  const { marketingConsent } = search

  // Every change starts from the first page. An undefined value leaves the
  // URL.
  const change = (changes: CustomersPageSearchType) =>
    onChangeSearch({ ...search, ...changes, _page: 1 })

  return (
    <FiltersPanel
      count={FILTER_KEYS.filter((key) => search[key] !== undefined).length}
      onClear={() => change(NO_FILTERS)}
      showLabel={t('filters.show', { count: total })}
    >
      <FilterSelect
        label={t('columns.segment')}
        value={search.segment}
        onChange={(segment) => change({ segment })}
        options={CUSTOMER_SEGMENTS.map((segment) => ({
          value: segment,
          label: t(`segments.${segment}`),
          icon: <SegmentIcon segment={segment} />,
        }))}
      />
      <div className="grid grid-cols-2 gap-2">
        <FilterSelect
          label={t('columns.type')}
          value={search.type}
          onChange={(type) => change({ type })}
          options={CUSTOMER_TYPES.map((type) => ({
            value: type,
            label: t(type),
          }))}
        />
        <FilterSelect
          label={t('columns.gender')}
          value={search.gender}
          onChange={(gender) => change({ gender })}
          options={GENDERS.map((gender) => ({
            value: gender,
            label: genderLabel(gender),
          }))}
        />
      </div>
      <FilterSelect
        label={t('columns.consent')}
        value={
          marketingConsent === undefined
            ? undefined
            : marketingConsent
              ? 'yes'
              : 'no'
        }
        onChange={(value) =>
          change({ marketingConsent: value ? value === 'yes' : undefined })
        }
        options={(['yes', 'no'] as const).map((value) => ({
          value,
          label: t(`consent.${value}`),
        }))}
      />
    </FiltersPanel>
  )
}
