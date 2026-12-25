import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useDebounce } from '@/hooks/use-debounce'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import type { BrandsPageSearchType } from '@/types/search'

type BrandsTableFiltersProps = {
  search: BrandsPageSearchType
  onChangeSearch: (filters: BrandsPageSearchType) => void
}

export function BrandsTableFilters({
  search,
  onChangeSearch,
}: BrandsTableFiltersProps) {
  const { t } = useTranslation()
  const [q, setQ] = useState(search.q || '')
  const debouncedSearch = useDebounce(q)

  const hasFilters = search.q

  useEffect(() => {
    if (search.q === debouncedSearch) return
    onChangeSearch({ ...search, q: debouncedSearch, _page: 1 })
  }, [debouncedSearch])

  return (
    <div className="flex items-center w-full md:w-auto">
      <Input
        placeholder={t('table.search')}
        value={q}
        onChange={(event) => setQ(event.target.value)}
        className="flex-1 border-r-0 rounded-tr-none rounded-br-none md:w-[140px]"
      />

      <Button
        variant="outline"
        size="sm"
        onClick={() => {}}
        className="h-9 rounded-tl-none rounded-bl-none disabled:opacity-100"
        title={t('table.resetFilters')}
        disabled={!hasFilters}
        onClickCapture={() => {
          const updatedSearch = { ...search }
          delete updatedSearch.q
          setQ('')
          onChangeSearch({ ...updatedSearch, _page: 1 })
        }}
      >
        <X className={!hasFilters ? 'opacity-35' : ''} />
      </Button>
    </div>
  )
}
