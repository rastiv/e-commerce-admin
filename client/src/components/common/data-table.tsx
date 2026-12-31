import { useState } from 'react'
import { flexRender, useTable } from '@tanstack/react-table'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useIsMobile } from '@/hooks/use-mobile'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
import { appTableFeatures } from '@/lib/table-features'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { TablePagination } from './table-pagination'
import { TableSortGroup } from './table-sort-group'
import type { AppTableFeatures } from '@/lib/table-features'
import type {
  ColumnDef,
  ColumnVisibilityState,
  RowData,
} from '@tanstack/react-table'

type Search = {
  _page?: number
  _limit?: number
  _sort?: string
  _order?: 'asc' | 'desc'
  [key: string]: any
}

type DataTableProps<TData extends RowData> = {
  data: Array<TData>
  tableName: string
  total: number
  routerKey: string
  columns: Array<ColumnDef<AppTableFeatures, TData>>
  filterComponent?: React.ComponentType<any>
  filterComponentProps?: Record<string, any>
  // After the sorting and the columns, such as a button that opens filters
  toolbarEnd?: React.ReactNode
  sortableColumns?: Record<string, string>
  // How the list comes when the URL does not say
  defaultSort?: { sort: string; order: 'asc' | 'desc' }
  hiddenColumns?: Array<string>
  emptyText?: string
}

export function DataTable<TData extends RowData>({
  data,
  tableName,
  total = 0,
  routerKey,
  columns,
  filterComponent: FilterComponent,
  filterComponentProps,
  toolbarEnd,
  sortableColumns = {},
  defaultSort = { sort: 'id', order: 'asc' },
  hiddenColumns,
  emptyText,
}: DataTableProps<TData>) {
  const formattedHiddenColumns = hiddenColumns?.reduce(
    (acc, column) => ({ ...acc, [column]: false }),
    {},
  )
  const [columnVisibility, setColumnVisibility] =
    useState<ColumnVisibilityState>(formattedHiddenColumns ?? {})

  const { set: setExcludedColumns } = useExcludedTableColumns(tableName)

  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const search = useSearch({ strict: false })

  const updateSearch = (newSearch: Search) => {
    navigate({ to: routerKey, search: newSearch })
  }

  const table = useTable({
    features: appTableFeatures,
    data,
    columns,
    onColumnVisibilityChange: setColumnVisibility,
    state: { columnVisibility },
  })

  const selectableColumns = table
    .getAllColumns()
    .filter((column) => column.getCanHide())
    // Keep the column object as is: in TanStack Table 9 its methods live on
    // the prototype, so a spread copy would lose getIsVisible and the rest
    .map((column) => ({
      column,
      name: column.columnDef.meta?.columnName || column.id,
    }))

  return (
    <>
      <div className="flex gap-2 flex-col justify-between items-center mb-2 md:flex-row">
        {FilterComponent && (
          <FilterComponent
            table={table}
            search={search}
            onChangeSearch={updateSearch}
            {...filterComponentProps}
          />
        )}
        <div className="flex gap-1 w-full md:ml-auto md:w-auto">
          {Object.keys(sortableColumns).length > 0 && (
            <TableSortGroup
              sortableColumns={sortableColumns}
              values={{
                sort: (search as Search)._sort ?? defaultSort.sort,
                order: (search as Search)._order ?? defaultSort.order,
              }}
              onChange={({ sort, order }) => {
                updateSearch({
                  ...search,
                  _sort: sort,
                  _order: order,
                  _page: 1,
                })
              }}
              className="flex-1"
            />
          )}

          {!isMobile && selectableColumns.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="flex-1"
                render={<Button variant="outline" className="ml-auto" />}
              >
                {t('table.columns')} <ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {selectableColumns.map(({ column, name }) => {
                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) => {
                        const next = { ...columnVisibility, [column.id]: value }
                        setColumnVisibility(next)
                        setExcludedColumns(
                          Object.keys(next).filter((key) => !next[key]),
                        )
                      }}
                    >
                      {name}
                    </DropdownMenuCheckboxItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {toolbarEnd}
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader className="bg-muted">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead
                      key={header.id}
                      className={
                        header.column.columnDef.meta?.headerClassName ||
                        header.column.columnDef.meta?.className
                      }
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={
                        cell.column.columnDef.meta?.cellClassName ||
                        cell.column.columnDef.meta?.className
                      }
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center font-semibold"
                >
                  {emptyText ?? t('table.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        page={(search as Search)._page ?? 1}
        limit={(search as Search)._limit ?? 10}
        total={total}
        onChange={(page, limit) =>
          updateSearch({ ...search, _page: page, _limit: limit })
        }
      />
    </>
  )
}
