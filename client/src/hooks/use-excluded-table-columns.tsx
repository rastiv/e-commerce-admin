// The columns the user hid, by table. A choice that cannot be read or saved
// must not take the table with it: it then shows the columns it starts with.
const STORAGE_KEY = 'tableColumns'

const readAll = (): Record<string, unknown> => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return typeof saved === 'object' && saved !== null ? saved : {}
  } catch {
    return {}
  }
}

export function useExcludedTableColumns(
  tableName: string,
  initialColumns: Array<string> = [],
) {
  function get(): Array<string> {
    const columns = readAll()[tableName]
    return Array.isArray(columns) ? columns : initialColumns
  }

  // DataTable knows no initial columns, so it names all that are hidden
  function set(hidden: Array<string>) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...readAll(), [tableName]: hidden }),
      )
    } catch (error) {
      console.warn('Failed to save the hidden columns:', error)
    }
  }

  return { get, set }
}
