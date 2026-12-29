import { useState } from 'react'
import { Funnel } from 'lucide-react'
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
import { Button } from '../ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../ui/sheet'
import { RemoteCombobox } from '../common/remote-combobox'
import { FilterToggles } from './filter-toggles'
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

// A button with the number of filters in use, which opens them in a panel
// on the right. Each choice applies at once.
export function ProductsFilters({
  search,
  onChangeSearch,
  total,
}: ProductsFiltersProps) {
  const { t } = useTranslation('products')
  const { audienceLabel, colorLabel } = useLabels()
  const lang = useListLanguage()
  const [open, setOpen] = useState(false)

  const count = FILTER_KEYS.filter((key) => search[key] !== undefined).length

  // Every change starts from the first page. An undefined value leaves the
  // URL.
  const change = (changes: ProductsPageSearchType) =>
    onChangeSearch({ ...search, ...changes, _page: 1 })

  return (
    <>
      <Button
        variant="outline"
        title={t('filters.title')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Funnel />
        <span className="sr-only">{t('filters.title')}</span>
        {count > 0 && (
          <span className="bg-brand flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs text-white dark:text-black">
            {count}
          </span>
        )}
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        {/* On a phone a little wider than the menu on the left (18rem), with
            the page still in sight */}
        <SheetContent className="w-80 max-w-[85vw] gap-0 sm:w-96">
          <SheetHeader className="border-b">
            <SheetTitle>{t('filters.title')}</SheetTitle>
          </SheetHeader>

          <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">
                {t('columns.category')}
              </span>
              <RemoteCombobox
                label={t('columns.category')}
                placeholder={t('filters.all')}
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
                placeholder={t('filters.all')}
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
          </div>

          <div className="flex flex-wrap gap-2 border-t p-4">
            <Button
              variant="outline"
              className="flex-1"
              disabled={count === 0}
              onClick={() => change(NO_FILTERS)}
            >
              {t('filters.clear')}
            </Button>
            <Button className="flex-1" onClick={() => setOpen(false)}>
              {t('filters.show', { count: total })}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
