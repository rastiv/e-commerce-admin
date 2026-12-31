import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { returnedTotalOf } from 'shopdesk-shared/discounts'
import { orderBalance } from 'shopdesk-shared/orders'
import { useMoneyIn } from '@/hooks/use-money'
import { Button } from '../ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { OrderItemOptions } from './order-items'
import type { OrderDetails, OrderItem } from '@/types/order'

type ReturnedItems = Array<{ id: number; quantity: number }>

type OrderReturnProps = {
  order: OrderDetails
  isPending: boolean
  onReturn: (items: ReturnedItems) => void
  onClose: () => void
}

const keptOf = (item: OrderItem) => item.quantity - item.returnedQuantity

function OrderReturn({
  order,
  isPending,
  onReturn,
  onClose,
}: OrderReturnProps) {
  const { t } = useTranslation('orders')
  const formatMoney = useMoneyIn(order.currency)
  const [quantities, setQuantities] = useState<Record<number, number>>({})

  const items = order.items.filter((item) => keptOf(item) > 0)
  const quantityOf = (item: OrderItem) =>
    Math.min(quantities[item.id] ?? 0, keptOf(item))
  const change = (item: OrderItem, quantity: number) =>
    setQuantities((current) => ({ ...current, [item.id]: quantity }))

  const count = items.reduce((sum, item) => sum + quantityOf(item), 0)
  const isWhole = items.every((item) => quantityOf(item) === keptOf(item))
  // What the order will owe, by the rules the API uses
  const balance = orderBalance({
    ...order,
    status: isWhole ? 'returned' : 'partially_returned',
    returnedTotal: returnedTotalOf(
      order,
      order.items.map((item) => ({
        price: item.price,
        returnedQuantity: item.returnedQuantity + quantityOf(item),
      })),
    ),
  })

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('returns.title')}</DialogTitle>
        <DialogDescription>{t('returns.description')}</DialogDescription>
      </DialogHeader>

      <ul className="divide-y">
        {items.map((item) => {
          const quantity = quantityOf(item)
          const name = [item.name, item.size].filter(Boolean).join(', ')
          return (
            <li
              key={item.id}
              className="flex items-center justify-between gap-4 py-3"
            >
              <div className="flex min-w-0 flex-col gap-1 text-sm">
                {item.name}
                <OrderItemOptions item={item} />
              </div>
              <div className="flex shrink-0 items-center gap-2 text-sm">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8"
                  disabled={quantity === 0}
                  onClick={() => change(item, quantity - 1)}
                >
                  <Minus />
                  <span className="sr-only">{t('returns.less', { name })}</span>
                </Button>
                <span aria-live="polite" className="min-w-12 text-center">
                  {quantity} {t('returns.ofCount', { count: keptOf(item) })}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8"
                  disabled={quantity === keptOf(item)}
                  onClick={() => change(item, quantity + 1)}
                >
                  <Plus />
                  <span className="sr-only">{t('returns.more', { name })}</span>
                </Button>
              </div>
            </li>
          )
        })}
      </ul>

      {count === 0 ? (
        <Button
          variant="outline"
          size="sm"
          className="justify-self-start"
          onClick={() =>
            setQuantities(
              Object.fromEntries(items.map((item) => [item.id, keptOf(item)])),
            )
          }
        >
          {t('returns.all')}
        </Button>
      ) : (
        <div className="bg-muted flex flex-col gap-1 rounded-md p-3 text-sm">
          {balance === 0 ? (
            <p>{t('returns.settled')}</p>
          ) : (
            <p className="flex justify-between gap-4 font-semibold">
              <span>
                {t(balance < 0 ? 'returns.toRefund' : 'returns.toPay')}
              </span>
              <span>{formatMoney(Math.abs(balance))}</span>
            </p>
          )}
          {isWhole && order.shippingPrice > 0 && (
            <p className="text-muted-foreground">{t('returns.whole')}</p>
          )}
          <p className="text-muted-foreground">{t('confirm.final')}</p>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('confirm.back')}
        </Button>
        <Button
          disabled={count === 0 || isPending}
          onClick={() =>
            onReturn(
              items
                .map((item) => ({ id: item.id, quantity: quantityOf(item) }))
                .filter(({ quantity }) => quantity > 0),
            )
          }
        >
          {t('returns.submit', { count })}
        </Button>
      </DialogFooter>
    </>
  )
}

// The choice of what came back. It is inside the popup, so each opening
// starts from nothing.
export function OrderReturnDialog({
  open,
  ...props
}: OrderReturnProps & { open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && props.onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        <OrderReturn {...props} />
      </DialogContent>
    </Dialog>
  )
}
