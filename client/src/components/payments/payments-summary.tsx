import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { currencyQueryOptions } from '@/api/settings'
import { useMoneyIn } from '@/hooks/use-money'
import type { Currency } from 'shopdesk-shared/currencies'
import type { PaymentTotals } from '@/types/payment'

const FIGURES = ['received', 'refunded', 'net', 'vat'] as const

function Amount({
  cents,
  currency,
}: {
  cents: number
  currency: Currency | undefined
}) {
  return useMoneyIn(currency)(cents)
}

// What came in and went out over all that matches the filters. Each currency
// has a line of its own, as a sum of several means nothing.
export function PaymentsSummary({ totals }: { totals: Array<PaymentTotals> }) {
  const { t } = useTranslation('payments')
  const { data: currency } = useQuery(currencyQueryOptions())
  const lines = totals.length
    ? totals
    : [{ currency, received: 0, refunded: 0, net: 0, vat: 0 }]

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {FIGURES.map((figure) => (
        <div
          key={figure}
          className="bg-card flex flex-col gap-1 rounded-xl border px-5 py-4 shadow-sm"
        >
          <dt className="text-muted-foreground text-sm">
            {t(`summary.${figure}`)}
          </dt>
          {lines.map((line) => (
            <dd key={line.currency} className="text-xl font-semibold">
              <Amount cents={line[figure]} currency={line.currency} />
            </dd>
          ))}
        </div>
      ))}
    </dl>
  )
}
