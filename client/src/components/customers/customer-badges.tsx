import {
  CircleDashed,
  Crown,
  Hourglass,
  Repeat,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../ui/badge'
import type { LucideIcon } from 'lucide-react'
import type { CustomerSegment, CustomerType } from 'shopdesk-shared/customers'
import type { Customer } from '@/types/customers'

const SEGMENT_ICONS: Record<CustomerSegment, [LucideIcon, string]> = {
  no_orders: [CircleDashed, 'text-muted-foreground'],
  new: [Sparkles, 'text-blue-600 dark:text-blue-400'],
  regular: [Repeat, 'text-green-600 dark:text-green-400'],
  vip: [Crown, 'text-amber-600 dark:text-amber-400'],
  lapsed: [Hourglass, 'text-red-600 dark:text-red-400'],
}

const TYPE_ICONS: Record<CustomerType, LucideIcon> = {
  registered: UserCheck,
  guest: User,
}

export const customerName = ({
  firstName,
  lastName,
}: Pick<Customer, 'firstName' | 'lastName'>) => `${firstName} ${lastName}`

export const customerType = ({
  registeredAt,
}: Pick<Customer, 'registeredAt'>): CustomerType =>
  registeredAt ? 'registered' : 'guest'

export function SegmentIcon({ segment }: { segment: CustomerSegment }) {
  const [Icon, color] = SEGMENT_ICONS[segment]
  return <Icon aria-hidden className={color} />
}

export function TypeIcon({ type }: { type: CustomerType }) {
  const Icon = TYPE_ICONS[type]
  return <Icon aria-hidden />
}

export function SegmentBadge({ segment }: { segment: CustomerSegment }) {
  const { t } = useTranslation('customers')
  return (
    <Badge variant="outline" className="text-muted-foreground pl-1">
      <SegmentIcon segment={segment} />
      {t(`segments.${segment}`)}
    </Badge>
  )
}
