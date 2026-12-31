// The page from which the orders of a promo code were opened, so that their
// list has a way back to it. It lasts for the tab, and so through a reload, a
// change of the other filters and a look at one of the orders.
const STORAGE_KEY = 'ordersOrigin'

export const rememberOrdersOrigin = (discountId: number) => {
  const { pathname, search } = window.location
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ discountId, href: pathname + search }),
    )
  } catch (error) {
    console.warn('Failed to save where the orders were opened from:', error)
  }
}

// Nothing once the orders are of another code, or of all
export const ordersOrigin = (
  discountId: number | undefined,
): string | undefined => {
  try {
    const origin = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}')
    return discountId !== undefined && origin.discountId === discountId
      ? origin.href
      : undefined
  } catch {
    return undefined
  }
}
