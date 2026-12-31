import {
  Ban,
  Banknote,
  Check,
  CheckCheck,
  CircleDashed,
  Clock,
  CreditCard,
  HandCoins,
  Landmark,
  Package,
  Sparkles,
  Truck,
  Undo2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Badge } from '../ui/badge'
import type { LucideIcon } from 'lucide-react'
import type {
  OrderStatusFilter,
  PaymentMethod,
  PaymentStatusFilter,
} from 'shopdesk-shared/orders'
import type { Order } from '@/types/order'

const BLUE = 'text-blue-600 dark:text-blue-400'
const AMBER = 'text-amber-600 dark:text-amber-400'
const GREEN = 'text-green-600 dark:text-green-400'
const RED = 'text-red-600 dark:text-red-400'

const STATUS_ICONS: Record<OrderStatusFilter, [LucideIcon, string]> = {
  new: [Sparkles, BLUE],
  processing: [Clock, AMBER],
  packed: [Package, AMBER],
  shipped: [Truck, BLUE],
  delivered: [Check, GREEN],
  completed: [CheckCheck, GREEN],
  cancelled: [Ban, RED],
  partially_returned: [Undo2, AMBER],
  returned: [Undo2, RED],
}

const PAYMENT_ICONS: Record<PaymentStatusFilter, [LucideIcon, string]> = {
  unpaid: [CircleDashed, AMBER],
  paid: [Check, GREEN],
  partially_refunded: [Undo2, AMBER],
  refunded: [Undo2, RED],
  refund_due: [HandCoins, AMBER],
}

export const METHOD_ICONS: Record<PaymentMethod, LucideIcon> = {
  cash_on_delivery: Banknote,
  bank_transfer: Landmark,
  card: CreditCard,
}

export function OrderStatusIcon({ status }: { status: OrderStatusFilter }) {
  const [Icon, color] = STATUS_ICONS[status]
  return <Icon aria-hidden className={color} />
}

export function PaymentStatusIcon({ status }: { status: PaymentStatusFilter }) {
  const [Icon, color] = PAYMENT_ICONS[status]
  return <Icon aria-hidden className={color} />
}

export function PaymentMethodIcon({ method }: { method: PaymentMethod }) {
  const Icon = METHOD_ICONS[method]
  return <Icon aria-hidden />
}

// Once the time for a return is over and nothing is owed, the order shows as
// completed, with a second line for one that was returned in part
export function OrderStatusBadge({
  order,
  className,
}: {
  order: Pick<Order, 'status' | 'isCompleted'>
  className?: string
}) {
  const { t } = useTranslation('orders')
  const { status, isCompleted } = order
  return (
    <div className={cn('flex flex-col items-start gap-1', className)}>
      <Badge variant="outline" className="text-muted-foreground pl-1">
        <OrderStatusIcon status={isCompleted ? 'completed' : status} />
        {isCompleted ? t('completed') : t(`statuses.${status}`)}
      </Badge>
      {isCompleted && status === 'partially_returned' && (
        <span className="text-muted-foreground pl-1 text-xs">
          {t(`statuses.${status}`)}
        </span>
      )}
    </div>
  )
}

export function OrderPaymentBadge({
  order,
}: {
  order: Pick<Order, 'paymentStatus' | 'paymentMethod'>
}) {
  const { t } = useTranslation('orders')
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge variant="outline" className="text-muted-foreground pl-1">
        <PaymentStatusIcon status={order.paymentStatus} />
        {t(`paymentStatuses.${order.paymentStatus}`)}
      </Badge>
      <span className="text-muted-foreground pl-1 text-xs">
        {t(`paymentMethods.${order.paymentMethod}`)}
      </span>
    </div>
  )
}
