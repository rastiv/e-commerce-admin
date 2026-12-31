import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { ROLES } from '@/lib/roles'
import { FilterSelect } from '../common/filter-select'
import { TableSearch } from '../common/table-search'
import type { UsersPageSearchType } from '@/types/search'

type UsersTableFiltersProps = {
  search: UsersPageSearchType
  onChangeSearch: (search: UsersPageSearchType) => void
}

// The search with the only filter next to it, so it needs no panel
export function UsersTableFilters({
  search,
  onChangeSearch,
}: UsersTableFiltersProps) {
  const { t } = useTranslation('users')
  const { roleLabel } = useLabels()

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
        label={t('columns.role')}
        value={search.role}
        // From the first page. An undefined value leaves the URL.
        onChange={(role) => onChangeSearch({ ...search, role, _page: 1 })}
        options={Object.values(ROLES).map((role) => ({
          value: role,
          label: roleLabel(role),
        }))}
      />
    </div>
  )
}
