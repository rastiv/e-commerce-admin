const STORAGE_KEY = 'tableColumns'

export function useExcludedTableColumns(
  tableName: string,
  initialColumns?: Array<string>,
) {
  const columns = window.localStorage.getItem(STORAGE_KEY)
  const parsedColumns = columns ? JSON.parse(columns) : {}

  if (!parsedColumns[tableName] && initialColumns) {
    parsedColumns[tableName] = initialColumns
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsedColumns))
  }

  function set(column: string, value: boolean) {
    const updatedColumns = value
      ? [...parsedColumns[tableName].filter((c: string) => c !== column)]
      : [...parsedColumns[tableName], column]
    parsedColumns[tableName] = updatedColumns
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsedColumns))
  }

  function get() {
    return parsedColumns[tableName] || []
  }

  return { get, set }
}
