// The currencies the shop can sell in, as ISO 4217 codes. Prices are stored
// in hundredths, such as cents, so a currency without them, such as the yen,
// cannot be on this list. The client names them with Intl.DisplayNames.
export const CURRENCY_CODES = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'CAD',
  'AUD',
  'CZK',
  'DKK',
  'NOK',
  'PLN',
  'RON',
  'SEK',
  'TRY',
] as const

export type Currency = (typeof CURRENCY_CODES)[number]

// The shop's currency until an administrator picks another one
export const DEFAULT_CURRENCY: Currency = 'EUR'
