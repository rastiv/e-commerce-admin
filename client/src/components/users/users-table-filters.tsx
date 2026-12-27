import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ROLES } from '@/lib/roles'
import { useDebounce } from '@/hooks/use-debounce'
import { useLabels } from '@/hooks/use-labels'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import type { AppTableFeatures } from '@/lib/table-features'
import type { Table } from '@tanstack/react-table'
import type { UsersList } from '@/types/user'
import type { UsersPageSearchType } from '@/types/search'

type UsersTableFiltersProps = {
  table: Table<AppTableFeatures, UsersList>
  search: UsersPageSearchType
  onChangeSearch: (filters: UsersPageSearchType) => void
}

export function UsersTableFilters({
  search,
  onChangeSearch,
}: UsersTableFiltersProps) {
  const { t } = useTranslation(['users', 'common'])
  const { roleLabel } = useLabels()
  const [q, setQ] = useState(search.q || '')
  const debouncedSearch = useDebounce(q)

  const hasFilters = search.q || search.role

  useEffect(() => {
    if (search.q === debouncedSearch) return
    onChangeSearch({ ...search, q: debouncedSearch, _page: 1 })
  }, [debouncedSearch])

  return (
    <div className="flex items-center w-full md:w-auto">
      <Input
        placeholder={t('common:table.search')}
        value={q}
        onChange={(event) => setQ(event.target.value)}
        className="flex-1 border-r-0 rounded-tr-none rounded-br-none md:w-[140px]"
      />
      <Select
        value={search.role || null}
        onValueChange={(value) => {
          onChangeSearch({ ...search, role: value ?? undefined, _page: 1 })
        }}
        items={Object.values(ROLES).map((role) => ({
          value: role,
          label: roleLabel(role),
        }))}
      >
        <SelectTrigger className="flex-1 rounded-none md:w-[140px]">
          <SelectValue placeholder={t('columns.role')} />
        </SelectTrigger>
        <SelectContent>
          {Object.values(ROLES).map((role) => (
            <SelectItem key={role} value={role}>
              {roleLabel(role)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {}}
        className="h-9 border-l-0 rounded-tl-none rounded-bl-none disabled:opacity-100"
        title={t('common:table.resetFilters')}
        disabled={!hasFilters}
        onClickCapture={() => {
          const updatedSearch = { ...search }
          delete updatedSearch.q
          delete updatedSearch.role
          setQ('')
          onChangeSearch({ ...updatedSearch, _page: 1 })
        }}
      >
        <X className={!hasFilters ? 'opacity-35' : ''} />
      </Button>
    </div>
  )
}
