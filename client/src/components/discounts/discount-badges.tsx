import { CalendarX, Check, CheckCheck, Clock, Power } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormat } from '@/hooks/use-format'
import { useMoney } from '@/hooks/use-money'
import { firstMinuteOf, lastMinuteOf } from '@/lib/moments'
import { Badge } from '../ui/badge'
import type { LucideIcon } from 'lucide-react'
import type { DiscountStatus } from 'shopdesk-shared/discounts'
import type { Discount } from '@/types/discount'

const STATUS_ICONS: Record<DiscountStatus, [LucideIcon, string]> = {
  active: [Check, 'text-green-600 dark:text-green-400'],
  scheduled: [Clock, 'text-blue-600 dark:text-blue-400'],
  used_up: [CheckCheck, 'text-amber-600 dark:text-amber-400'],
  expired: [CalendarX, 'text-red-600 dark:text-red-400'],
  inactive: [Power, 'text-muted-foreground'],
}

export function DiscountStatusIcon({ status }: { status: DiscountStatus }) {
  const [Icon, color] = STATUS_ICONS[status]
  return <Icon aria-hidden className={color} />
}

export function DiscountStatusBadge({ status }: { status: DiscountStatus }) {
  const { t } = useTranslation('discounts')
  return (
    <Badge variant="outline" className="text-muted-foreground pl-1">
      <DiscountStatusIcon status={status} />
      {t(`statuses.${status}`)}
    </Badge>
  )
}

// The terms of a discount as short texts, in the active language
export function useDiscountTexts() {
  const { t } = useTranslation('discounts')
  const { formatDateTime, formatNumber } = useFormat()
  const { formatMoney } = useMoney()

  return {
    valueText: ({ type, value }: Pick<Discount, 'type' | 'value'>) =>
      type === 'percent' ? `${formatNumber(value)}%` : formatMoney(value),

    // The start and the end as two lines, or one line where an end is missing
    periodLines: ({
      startsAt,
      endsAt,
    }: Pick<Discount, 'startsAt' | 'endsAt'>) => {
      const from = startsAt && formatDateTime(firstMinuteOf(startsAt))
      const to = endsAt && formatDateTime(lastMinuteOf(endsAt))
      if (from && to) return [from, to]
      if (from) return [t('from', { date: from })]
      return [to ? t('until', { date: to }) : t('noPeriod')]
    },

    usesText: ({
      usedCount,
      maxUses,
    }: Pick<Discount, 'usedCount' | 'maxUses'>) =>
      maxUses === null
        ? formatNumber(usedCount)
        : t('uses', { used: usedCount, max: maxUses }),
  }
}
