import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { amountDue } from 'shopdesk-shared/orders'
import { customerOrdersQueryOptions } from '@/api/orders'
import { useFormat } from '@/hooks/use-format'
import { useMoneyIn } from '@/hooks/use-money'
import { TABLE_LINK } from '@/lib/table-features'
import { cn } from '@/lib/utils'
import { Spinner } from '../common/spinner'
import { OrderStatusBadge } from '../orders/order-badges'
import { Button } from '../ui/button'
import type { Order } from '@/types/order'

// The amount is what the customer keeps of the order, so the rows add up to
// what they spent. The first total shows crossed out where it differs.
function OrderRow({ order }: { order: Order }) {
  const { t } = useTranslation('orders')
  const { formatMomentDay } = useFormat()
  const formatMoney = useMoneyIn(order.currency)
  const kept = amountDue(order)
  return (
    <li className="flex items-start justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
      <div className="flex flex-col gap-1">
        <Link
          to="/orders/$orderId"
          params={{ orderId: String(order.id) }}
          className={cn('font-medium', TABLE_LINK)}
        >
          {t('name', { id: order.id })}
        </Link>
        <span className="text-muted-foreground">
          {formatMomentDay(order.createdAt)}
        </span>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className="flex gap-2 tabular-nums">
          {kept !== order.total && (
            <s className="text-muted-foreground">{formatMoney(order.total)}</s>
          )}
          {formatMoney(kept)}
        </span>
        <OrderStatusBadge order={order} className="items-end" />
      </div>
    </li>
  )
}

// All orders of the customer, a few at a time. The cancelled ones are here
// too, though the figures leave them out.
export function CustomerOrders({ customerId }: { customerId: number }) {
  const { t } = useTranslation('customers')
  const { data, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery(customerOrdersQueryOptions(customerId))

  if (!data) {
    return isError ? (
      <p className="text-muted-foreground text-sm">{t('page.ordersFailed')}</p>
    ) : (
      <Spinner />
    )
  }
  const orders = data.pages.flatMap((page) => page.data)
  if (orders.length === 0) {
    return <p className="text-muted-foreground text-sm">{t('page.noOrders')}</p>
  }
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label={t('columns.orderCount')} className="divide-y">
        {orders.map((order) => (
          <OrderRow key={order.id} order={order} />
        ))}
      </ul>
      {hasNextPage && (
        <Button
          variant="outline"
          className="self-start"
          disabled={isFetchingNextPage}
          onClick={() => fetchNextPage()}
        >
          {t('page.showMore', {
            // The next page, or what is left
            count: Math.min(
              data.pages[0].data.length,
              data.pages[0].total - orders.length,
            ),
          })}
        </Button>
      )}
    </div>
  )
}
