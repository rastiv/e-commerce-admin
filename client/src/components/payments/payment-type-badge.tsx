import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../ui/badge'
import type { PaymentEvent } from 'shopdesk-shared/orders'

export function PaymentTypeIcon({ type }: { type: PaymentEvent }) {
  return type === 'paid' ? (
    <ArrowDownLeft aria-hidden className="text-green-600 dark:text-green-400" />
  ) : (
    <ArrowUpRight aria-hidden className="text-red-600 dark:text-red-400" />
  )
}

export function PaymentTypeBadge({ type }: { type: PaymentEvent }) {
  const { t } = useTranslation('payments')
  return (
    <Badge variant="outline" className="text-muted-foreground pl-1">
      <PaymentTypeIcon type={type} />
      {t(`types.${type}`)}
    </Badge>
  )
}
