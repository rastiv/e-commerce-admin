import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/button'
import { Label } from '../ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'

type TablePaginationProps = {
  page: number
  limit: number
  total: number
  onChange: (page: number, limit: number) => void
  pageSizes?: Array<number>
}

export function TablePagination({
  page,
  limit,
  total,
  onChange,
  pageSizes = [2, 5, 10, 20, 30, 40, 50],
}: TablePaginationProps) {
  const { t } = useTranslation()
  const pages = Math.ceil(total / limit)

  if (total === 0) {
    null
  }

  return (
    <div className="flex items-center justify-between mt-2">
      <div className="text-muted-foreground hidden flex-1 text-sm lg:flex">
        {t('table.items', { count: total })}
      </div>
      <div className="flex w-full items-center gap-8 lg:w-fit">
        <div className="hidden items-center gap-2 lg:flex">
          <Label htmlFor="rows-per-page" className="text-sm font-medium">
            {t('table.rowsPerPage')}
          </Label>
          <Select
            value={limit.toString()}
            onValueChange={(value) => {
              if (value) onChange(1, +value)
            }}
          >
            <SelectTrigger size="sm" className="w-16" id="rows-per-page">
              <SelectValue placeholder={limit} />
            </SelectTrigger>
            <SelectContent side="top">
              {pageSizes.map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex w-fit items-center justify-center text-sm font-medium">
          {t('table.page', { page, pages })}
        </div>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Button
            variant="outline"
            className="hidden h-8 w-8 p-0 lg:flex"
            onClick={() => onChange(1, limit)}
            disabled={page <= 1}
          >
            <span className="sr-only">{t('table.firstPage')}</span>
            <ChevronsLeft />
          </Button>
          <Button
            variant="outline"
            className="size-8"
            size="icon"
            onClick={() => onChange(page - 1, limit)}
            disabled={page <= 1}
          >
            <span className="sr-only">{t('table.previousPage')}</span>
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            className="size-8"
            size="icon"
            onClick={() => onChange(page + 1, limit)}
            disabled={page >= pages}
          >
            <span className="sr-only">{t('table.nextPage')}</span>
            <ChevronRight />
          </Button>
          <Button
            variant="outline"
            className="hidden size-8 lg:flex"
            size="icon"
            onClick={() => onChange(pages, limit)}
            disabled={page >= pages}
          >
            <span className="sr-only">{t('table.lastPage')}</span>
            <ChevronsRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
