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

// TanStack Table 9 features are opt-in. The tables sort, filter and
// paginate on the server, so they only need column visibility.
export const appTableFeatures = tableFeatures({
  columnVisibilityFeature,
  columnMeta: metaHelper<AppColumnMeta>(),
})

// Pass as the first type argument: ColumnDef<AppTableFeatures, Customer>
export type AppTableFeatures = typeof appTableFeatures
