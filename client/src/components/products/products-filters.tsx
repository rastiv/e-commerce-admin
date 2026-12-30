import { useTranslation } from 'react-i18next'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { brandOptionQueryOptions, brandOptionsQueryOptions } from '@/api/brands'
import {
  categoryOptionQueryOptions,
  categoryOptionsQueryOptions,
} from '@/api/categories'
import { useLabels } from '@/hooks/use-labels'
import { useListLanguage } from '@/hooks/use-list-language'
import { COLOR_IDS } from '@/lib/colors'
import { FilterToggles } from '../common/filter-toggles'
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
} satisfies ProductsPageSearchType

const FILTER_KEYS = Object.keys(NO_FILTERS) as Array<keyof typeof NO_FILTERS>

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
      <FilterToggles
        label={t('columns.audience')}
        value={search.audience}
        onChange={(audience) => change({ audience })}
        options={AUDIENCE_IDS.map((id) => ({
          value: id,
          label: audienceLabel(id),
        }))}
      />
      <FilterToggles
        label={t('columns.stock')}
        value={
          search.inStock === undefined
            ? undefined
            : search.inStock
              ? 'inStock'
              : 'soldOut'
        }
        onChange={(value) =>
          change({ inStock: value ? value === 'inStock' : undefined })
        }
        options={[
          { value: 'inStock', label: t('stock.inStock') },
          { value: 'soldOut', label: t('stock.soldOut') },
        ]}
      />
      <FilterToggles
        label={t('filters.color')}
        value={search.color}
        onChange={(color) => change({ color })}
        options={COLOR_IDS.map((id) => ({
          value: id,
          label: colorLabel(id),
          icon: <ColorSwatch color={id} />,
        }))}
      />
    </FiltersPanel>
  )
}
