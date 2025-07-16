import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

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
  return (
    <div className={cn('flex items-center', className)}>
      <Select
        value={values.sort}
        onValueChange={(columnId: string) => {
          onChange({
            ...values,
            sort: columnId,
          })
        }}
      >
        <SelectTrigger
          className={cn(
            'w-[180px] rounded-tr-none rounded-br-none flex-1',
            width,
          )}
        >
          <SelectValue placeholder="Select column" />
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
        title={values.order === 'asc' ? 'Sort Ascending' : 'Sort Descending'}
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
