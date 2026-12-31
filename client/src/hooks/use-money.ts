import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { currencyQueryOptions } from '@/api/settings'
import { createMoneyFormat, createShortMoneyFormat } from '@/lib/format'
import { useLanguage } from './use-language'
import type { Currency } from 'shopdesk-shared/currencies'

// Money in the shop's currency and the active language. The protected layout
// loads the currency first. If that failed, the amount shows with no
// currency, rather than with a wrong one.
export function useMoney() {
  const language = useLanguage()
  const { data: currency } = useQuery(currencyQueryOptions())
  const formatMoney = useMemo(
    () => createMoneyFormat(language, currency),
    [language, currency],
  )
  const formatMoneyShort = useMemo(
    () => createShortMoneyFormat(language, currency),
    [language, currency],
  )
  // The label of a field for an amount, such as "Price (EUR)"
  const withCurrency = (label: string) =>
    currency ? `${label} (${currency})` : label

  return { formatMoney, formatMoneyShort, withCurrency }
}

// Money in a currency of its own, such as an order's, which may no longer be
// the shop's
export function useMoneyIn(currency: Currency | undefined) {
  const language = useLanguage()
  return useMemo(
    () => createMoneyFormat(language, currency),
    [language, currency],
  )
}
