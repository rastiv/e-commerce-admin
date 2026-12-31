import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { LOW_STOCK } from 'shopdesk-shared/stock'
import { brandOptionQueryOptions, brandOptionsQueryOptions } from '@/api/brands'
import {
  categoryOptionQueryOptions,
  categoryOptionsQueryOptions,
} from '@/api/categories'
import { highestPriceQueryOptions } from '@/api/products'
import { useLabels } from '@/hooks/use-labels'
import { useListLanguage } from '@/hooks/use-list-language'
import { COLOR_IDS } from '@/lib/colors'
import { amountOf } from '@/lib/price'
import { AmountFilter } from '../common/amount-filter'
import { FilterSelect } from '../common/filter-select'
import { FiltersPanel } from '../common/filters-panel'
import { RemoteCombobox } from '../common/remote-combobox'
import { ColorSwatch } from './product-variants'
import type { ProductsPageSearchType } from '@/types/search'

const NO_FILTERS = {
  categoryId: undefined,
  brandId: undefined,
  audience: undefined,
  color: undefined,
  inStock: undefined,
  lowStock: undefined,
  minPrice: undefined,
  maxPrice: undefined,
} satisfies ProductsPageSearchType

const FILTER_KEYS = Object.keys(NO_FILTERS) as Array<keyof typeof NO_FILTERS>

// The choices of one dropdown, each a filter of its own in the URL
const STOCK_FILTERS = {
  inStock: { inStock: true, lowStock: undefined },
  low: { inStock: undefined, lowStock: true },
  soldOut: { inStock: false, lowStock: undefined },
} satisfies Record<string, ProductsPageSearchType>

const stockFilterOf = ({ inStock, lowStock }: ProductsPageSearchType) => {
  if (lowStock) return 'low'
  if (inStock === undefined) return undefined
  return inStock ? 'inStock' : 'soldOut'
}

type ProductsFiltersProps = {
  search: ProductsPageSearchType
  onChangeSearch: (search: ProductsPageSearchType) => void
  // How many products match
  total: number
}

export function ProductsFilters({
  search,
  onChangeSearch,
  total,
}: ProductsFiltersProps) {
  const { t } = useTranslation(['products', 'common'])
  const { audienceLabel, colorLabel } = useLabels()
  const lang = useListLanguage()

  // Every change starts from the first page. An undefined value leaves the
  // URL.
  const change = (changes: ProductsPageSearchType) =>
    onChangeSearch({ ...search, ...changes, _page: 1 })

  return (
    <FiltersPanel
      count={FILTER_KEYS.filter((key) => search[key] !== undefined).length}
      onClear={() => change(NO_FILTERS)}
      showLabel={t('filters.show', { count: total })}
    >
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t('columns.category')}</span>
        <RemoteCombobox
          label={t('columns.category')}
          placeholder={t('common:table.all')}
          value={search.categoryId}
          onChange={(categoryId) => change({ categoryId })}
          optionsQuery={(text) => categoryOptionsQueryOptions(lang, text)}
          selectedQuery={(id) => categoryOptionQueryOptions(lang, id)}
          hint={t('filters.categoryHint')}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t('filters.brand')}</span>
        <RemoteCombobox
          label={t('filters.brand')}
          placeholder={t('common:table.all')}
          value={search.brandId}
          onChange={(brandId) => change({ brandId })}
          optionsQuery={brandOptionsQueryOptions}
          selectedQuery={brandOptionQueryOptions}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <FilterSelect
          label={t('columns.audience')}
          value={search.audience}
          onChange={(audience) => change({ audience })}
          options={AUDIENCE_IDS.map((id) => ({
            value: id,
            label: audienceLabel(id),
          }))}
        />
        <FilterSelect
          label={t('columns.stock')}
          value={stockFilterOf(search)}
          onChange={(value) =>
            change(
              value
                ? STOCK_FILTERS[value]
                : { inStock: undefined, lowStock: undefined },
            )
          }
          options={[
            { value: 'inStock', label: t('stock.inStock') },
            { value: 'low', label: t('stock.low', { count: LOW_STOCK }) },
            { value: 'soldOut', label: t('stock.soldOut') },
          ]}
        />
      </div>
      <FilterSelect
        label={t('filters.color')}
        value={search.color}
        onChange={(color) => change({ color })}
        options={COLOR_IDS.map((id) => ({
          value: id,
          label: colorLabel(id),
          icon: <ColorSwatch color={id} />,
        }))}
      />
      <PriceFilter search={search} change={change} />
    </FiltersPanel>
  )
}

// Its end comes from the API, loaded once the panel is open
function PriceFilter({
  search,
  change,
}: {
  search: ProductsPageSearchType
  change: (changes: ProductsPageSearchType) => void
}) {
  const { t } = useTranslation('products')
  const { data: highest = 0 } = useQuery(highestPriceQueryOptions())
  return (
    <AmountFilter
      label={t('columns.price')}
      value={{ min: amountOf(search.minPrice), max: amountOf(search.maxPrice) }}
      highest={highest}
      onChange={({ min, max }) => change({ minPrice: min, maxPrice: max })}
    />
  )
}
