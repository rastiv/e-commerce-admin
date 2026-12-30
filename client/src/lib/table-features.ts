import {
  columnVisibilityFeature,
  metaHelper,
  tableFeatures,
} from '@tanstack/react-table'

// What a column definition can carry in `meta`, read by DataTable
export type AppColumnMeta = {
  className?: string
  headerClassName?: string
  cellClassName?: string
  columnName?: string
}

// For the header and the cells of a column of amounts: to the right and in
// digits of one width, so the decimals line up. The space on the right keeps it
// apart from the next column.
export const AMOUNT_COLUMN = 'pr-4 text-right tabular-nums'

// TanStack Table 9 features are opt-in. The tables sort, filter and
// paginate on the server, so they only need column visibility.
export const appTableFeatures = tableFeatures({
  columnVisibilityFeature,
  columnMeta: metaHelper<AppColumnMeta>(),
})

// Pass as the first type argument: ColumnDef<AppTableFeatures, Customer>
export type AppTableFeatures = typeof appTableFeatures
