import { useTranslation } from 'react-i18next'
import { includedVat } from 'shopdesk-shared/vat'
import { useFormat } from '@/hooks/use-format'
import { useMoneyIn } from '@/hooks/use-money'
import { cn } from '@/lib/utils'
import type { OrderDetails } from '@/types/order'

type Row = { label: string; amount: number; className?: string }

function Rows({ rows, order }: { rows: Array<Row>; order: OrderDetails }) {
  const formatMoney = useMoneyIn(order.currency)
  return rows.map(({ label, amount, className }) => (
    <div key={label} className={cn('flex justify-between gap-4', className)}>
      <dt>{label}</dt>
      <dd>{formatMoney(amount)}</dd>
    </div>
  ))
}

// What the order costs, and below it what is paid, returned and left to
// settle
export function OrderTotals({ order }: { order: OrderDetails }) {
  const { t } = useTranslation('orders')
  const { formatNumber } = useFormat()
  const muted = 'text-muted-foreground'

  const costs: Array<Row> = [
    { label: t('page.itemsTotal'), amount: order.itemsTotal },
    ...(order.discountCode !== null
      ? [
          {
            label: t('page.discount', { code: order.discountCode }),
            amount: -order.discountTotal,
          },
        ]
      : []),
    { label: t('page.shipping'), amount: order.shippingPrice },
    ...(order.paymentFee > 0
      ? [{ label: t('page.paymentFee'), amount: order.paymentFee }]
      : []),
    {
      label: t('page.total'),
      amount: order.total,
      className: 'text-base font-semibold',
    },
    {
      label: t('page.vat', { rate: formatNumber(order.vatRate / 100) }),
      amount: includedVat(order.total, order.vatRate),
      className: cn(muted, 'text-xs'),
    },
  ]
  const money: Array<Row> = [
    { label: t('page.returnedTotal'), amount: -order.returnedTotal },
    { label: t('page.paid'), amount: order.paidTotal },
    { label: t('page.refunded'), amount: -order.refundedTotal },
  ].filter(({ amount }) => amount !== 0)

  return (
    <dl className="flex flex-col gap-2 border-t pt-4 text-sm">
      <Rows rows={costs} order={order} />
      {money.length > 0 && (
        <div className="mt-2 flex flex-col gap-2 border-t pt-4">
          <Rows rows={money} order={order} />
        </div>
      )}
      <div className="mt-2 border-t pt-4">
        {order.balance === 0 ? (
          <p className={muted}>{t('page.settled')}</p>
        ) : (
          <Rows
            rows={[
              {
                label: t(order.balance > 0 ? 'page.due' : 'page.owed'),
                amount: Math.abs(order.balance),
                className:
                  'text-base font-semibold text-amber-700 dark:text-amber-400',
              },
            ]}
            order={order}
          />
        )}
      </div>
    </dl>
  )
}
