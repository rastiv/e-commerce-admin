// The list the user looked at last, with its search, filters, sorting and
// page, so that the way back from one of its items leads to the same list.
const STORAGE_KEY = 'tableState'

// A page of one item, or of a new one
const ITEM_PATH = /^\/[a-zA-Z][a-zA-Z0-9_-]*\/(\d+|create)$/

export const rememberList = (pathname: string, search: object) => {
  if (ITEM_PATH.test(pathname)) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ pathname, search }))
  } catch (error) {
    console.warn('Failed to save the state of the list:', error)
  }
}

// What the URL of this list held, or nothing if another one was opened since.
// Read it when rendering, not in a loader, whose data the router keeps.
export const lastListSearch = (pathname: string): Record<string, unknown> => {
  try {
    const last = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return last.pathname === pathname ? (last.search ?? {}) : {}
  } catch {
    return {}
  }
}
