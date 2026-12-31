// Prices as a form keeps them, as text, and in the whole cents that the API
// takes

// The most the API takes: 100,000.00
const MAX_PRICE = 10_000_000

// An amount as typed, with a point or a comma, in whole cents. null for a
// text that is not one. The digits are read one part at a time, as
// 19.99 * 100 is not a whole number.
export const parsePrice = (text: string): number | null => {
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  const [, whole, rest = ''] = match
  const cents = Number(whole) * 100 + Number(rest.padEnd(2, '0'))
  return cents <= MAX_PRICE ? cents : null
}

export const toPriceText = (cents: number): string => (cents / 100).toFixed(2)

// Whole cents, or nothing for a text in the URL that is no amount
export const amountOf = (value: unknown) =>
  Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : undefined
