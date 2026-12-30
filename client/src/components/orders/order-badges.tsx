import {
  Ban,
  Check,
  CheckCheck,
  CircleDashed,
  Clock,
  Package,
  Sparkles,
  Truck,
  Undo2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../ui/badge'
import type { LucideIcon } from 'lucide-react'
import type { OrderStatus, PaymentStatus } from 'shopdesk-shared/orders'
import type { Order } from '@/types/order'

const BLUE = 'text-blue-600 dark:text-blue-400'
const AMBER = 'text-amber-600 dark:text-amber-400'
const GREEN = 'text-green-600 dark:text-green-400'
const RED = 'text-red-600 dark:text-red-400'

const STATUS_ICONS: Record<OrderStatus, [LucideIcon, string]> = {
  new: [Sparkles, BLUE],
  processing: [Clock, AMBER],
  packed: [Package, AMBER],
  shipped: [Truck, BLUE],
  delivered: [Check, GREEN],
  cancelled: [Ban, RED],
  partially_returned: [Undo2, AMBER],
  returned: [Undo2, RED],
}

const PAYMENT_ICONS: Record<PaymentStatus, [LucideIcon, string]> = {
  unpaid: [CircleDashed, AMBER],
  paid: [Check, GREEN],
  partially_refunded: [Undo2, AMBER],
  refunded: [Undo2, RED],
}

// Once the time for a return is over and nothing is owed, a second line says
// that the order is completed
export function OrderStatusBadge({
  order,
}: {
  order: Pick<Order, 'status' | 'isCompleted'>
}) {
  const { t } = useTranslation('orders')
  const [Icon, color] = STATUS_ICONS[order.status]
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge variant="outline" className="text-muted-foreground pl-1">
        <Icon className={color} />
        {t(`statuses.${order.status}`)}
      </Badge>
      {order.isCompleted && (
        <span className="text-muted-foreground flex items-center gap-1 pl-1 text-xs">
          <CheckCheck aria-hidden className="size-3" />
          {t('completed')}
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
  const [Icon, color] = PAYMENT_ICONS[order.paymentStatus]
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge variant="outline" className="text-muted-foreground pl-1">
        <Icon className={color} />
        {t(`paymentStatuses.${order.paymentStatus}`)}
      </Badge>
      <span className="text-muted-foreground pl-1 text-xs">
        {t(`paymentMethods.${order.paymentMethod}`)}
      </span>
    </div>
  )
}
