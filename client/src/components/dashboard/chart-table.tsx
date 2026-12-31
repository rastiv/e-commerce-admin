import { useTranslation } from 'react-i18next'
import { useMoney } from '@/hooks/use-money'
import type { SalesColumn } from '@/types/dashboard'

// The numbers of the chart for screen readers. A table cannot be as small as
// sr-only makes it, so its box hides it.
export function ChartTable({
  columns,
  averageText,
  nameOf,
}: {
  columns: Array<SalesColumn>
  averageText: string
  nameOf: (index: number) => string
}) {
  const { t } = useTranslation('dashboard')
  const { formatMoney } = useMoney()
  return (
    <div className="sr-only">
      <table>
        <caption>
          {t('chart.title')}. {averageText}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t('chart.period')}</th>
            <th scope="col">{t('sales')}</th>
            <th scope="col">{t('chart.orders')}</th>
          </tr>
        </thead>
        <tbody>
          {columns.map(({ start, sales, orderCount }, index) => (
            <tr key={start}>
              <th scope="row">{nameOf(index)}</th>
              <td>{formatMoney(sales)}</td>
              <td>{orderCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
