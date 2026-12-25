import { useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useIsMobile } from '@/hooks/use-mobile'
import { useExcludedTableColumns } from '@/hooks/use-excluded-table-columns'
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
import type { ColumnDef, VisibilityState } from '@tanstack/react-table'

type Search = {
  _page?: number
  _limit?: number
  _sort?: string
  _order?: 'asc' | 'desc'
  [key: string]: any
}

type DataTableProps<TData> = {
  data: Array<TData>
  tableName: string
  total: number
  routerKey: string
  columns: Array<ColumnDef<TData>>
  filterComponent?: React.ComponentType<any>
  filterComponentProps?: Record<string, any>
  sortableColumns?: Record<string, string>
  hiddenColumns?: Array<string>
  emptyText?: string
}

export function DataTable<TData>({
  data,
  tableName,
  total = 0,
  routerKey,
  columns,
  filterComponent: FilterComponent,
  filterComponentProps,
  sortableColumns = {},
  hiddenColumns,
  emptyText = 'No data available',
}: DataTableProps<TData>) {
  const formattedHiddenColumns = hiddenColumns?.reduce(
    (acc, column) => ({ ...acc, [column]: false }),
    {},
  )
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(
    formattedHiddenColumns ?? {},
  )

  const { set: setExcludedColumns } = useExcludedTableColumns(tableName)

  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const search = useSearch({ strict: false })

  const updateSearch = (newSearch: Search) => {
    navigate({ to: routerKey, search: newSearch })
  }

  const table = useReactTable({
    data: data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    state: { columnVisibility },
  })

  const selectableColumns = table
    .getAllColumns()
    .filter((column) => column.getCanHide())
    .map((column) => ({
      ...column,
      name:
        columns.find((c) => {
          // Type guard to check if column has accessorKey
          if ('accessorKey' in c && typeof c.accessorKey === 'string') {
            return c.accessorKey === column.id
          }
          return c.id === column.id
        })?.meta?.columnName ||
        column.columnDef.id ||
        column.id ||
        'Unknown',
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
        <div className="flex gap-1 w-full md:w-auto">
          {Object.keys(sortableColumns).length > 0 && (
            <TableSortGroup
              sortableColumns={sortableColumns}
              values={{
                sort: (search as Search)._sort ?? 'id',
                order: (search as Search)._order ?? 'asc',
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
              <DropdownMenuTrigger asChild className="flex-1">
                <Button variant="outline" className="ml-auto">
                  Columns <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {selectableColumns.map((column) => {
                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) => {
                        setExcludedColumns(column.id, !!value)
                        column.toggleVisibility(!!value)
                      }}
                    >
                      {column.name}
                    </DropdownMenuCheckboxItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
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
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && 'selected'}
                >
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
                  {emptyText}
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
