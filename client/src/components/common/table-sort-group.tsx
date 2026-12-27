import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'

type SortingValues = {
  sort: string
  order: 'asc' | 'desc'
}

type TableSortGroupProps = {
  sortableColumns: Record<string, string>
  values: SortingValues
  onChange: ({ sort, order }: SortingValues) => void
  width?: string
  className?: string
}

export function TableSortGroup({
  sortableColumns,
  values,
  onChange,
  width = 'w-32',
  className = '',
}: TableSortGroupProps) {
  const { t } = useTranslation()
  return (
    <div className={cn('flex items-center', className)}>
      <Select
        value={values.sort || null}
        onValueChange={(columnId) => {
          if (!columnId) return
          onChange({
            ...values,
            sort: columnId,
          })
        }}
        items={sortableColumns}
      >
        <SelectTrigger
          className={cn(
            'w-[180px] rounded-tr-none rounded-br-none flex-1',
            width,
          )}
        >
          <SelectValue placeholder={t('table.sortColumn')} />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(sortableColumns).map(([columnId, displayName]) => (
            <SelectItem key={columnId} value={columnId}>
              {displayName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          onChange({
            ...values,
            order: values.order === 'asc' ? 'desc' : 'asc',
          })
        }}
        className="h-full border-l-0 rounded-tl-none rounded-bl-none"
        title={
          values.order === 'asc'
            ? t('table.sortAscending')
            : t('table.sortDescending')
        }
      >
        {values.order === 'asc' ? (
          <ArrowDownWideNarrow />
        ) : (
          <ArrowUpNarrowWide />
        )}
      </Button>
    </div>
  )
}
