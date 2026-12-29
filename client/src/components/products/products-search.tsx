import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useDebounce } from '@/hooks/use-debounce'
import { Input } from '../ui/input'
import type { ProductsPageSearchType } from '@/types/search'

type ProductsSearchProps = {
  search: ProductsPageSearchType
  onChangeSearch: (search: ProductsPageSearchType) => void
}

// The search by name or SKU, on the left above the table
export function ProductsSearch({
  search,
  onChangeSearch,
}: ProductsSearchProps) {
  const { t } = useTranslation('products')
  // The URL may hold a number, such as ?q=42
  const [q, setQ] = useState(String(search.q ?? ''))
  const debouncedQ = useDebounce(q.trim())

  useEffect(() => {
    if (String(search.q ?? '') === debouncedQ) return
    onChangeSearch({ ...search, q: debouncedQ || undefined, _page: 1 })
  }, [debouncedQ])

  return (
    <div className="relative w-full md:max-w-sm">
      <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
      <Input
        aria-label={t('filters.search')}
        placeholder={t('filters.search')}
        value={q}
        onChange={(event) => setQ(event.target.value)}
        className="px-9"
      />
      {q && (
        <button
          type="button"
          onClick={() => setQ('')}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md outline-none focus-visible:ring-[3px]"
        >
          <X className="size-4" />
          <span className="sr-only">{t('filters.clearSearch')}</span>
        </button>
      )}
    </div>
  )
}
