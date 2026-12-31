import { Ban, Check, Megaphone, User } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { useMoney } from '@/hooks/use-money'
import { SectionCard } from '../common/section-card'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import type { Customer } from '@/types/customers'

const NONE = '–'

// What the customer's orders add up to
export function CustomerFigures({ customer }: { customer: Customer }) {
  const { t } = useTranslation('customers')
  const { formatMomentDay, formatNumber } = useFormat()
  const { formatMoney } = useMoney()
  const { lastOrderAt } = customer
  const figures = [
    {
      label: t('columns.orderCount'),
      value: formatNumber(customer.orderCount),
    },
    { label: t('columns.spent'), value: formatMoney(customer.spent) },
    {
      label: t('page.averageOrder'),
      value: formatMoney(customer.averageOrder),
    },
    {
      label: t('columns.lastOrderAt'),
      value: lastOrderAt ? formatMomentDay(lastOrderAt) : NONE,
    },
  ]

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {figures.map(({ label, value }) => (
        <div
          key={label}
          className="bg-card flex flex-col gap-1 rounded-xl border px-5 py-4 shadow-sm"
        >
          <dt className="text-muted-foreground text-sm">{label}</dt>
          <dd className="text-xl font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function CustomerDetailsCard({ customer }: { customer: Customer }) {
  const { t } = useTranslation(['customers', 'common'])
  const { genderLabel } = useLabels()
  const { formatMomentDay, formatISODate } = useFormat()
  const { registeredAt } = customer
  const details = [
    { label: t('common:fields.email'), value: customer.email },
    { label: t('common:fields.phone'), value: customer.phone },
    {
      label: t('columns.gender'),
      value: customer.gender && genderLabel(customer.gender),
    },
    {
      label: t('columns.birthDate'),
      value: customer.birthDate && formatISODate(customer.birthDate),
    },
    {
      label: registeredAt ? t('columns.registeredAt') : t('columns.createdAt'),
      value: formatMomentDay(registeredAt ?? customer.createdAt),
    },
  ]

  return (
    <SectionCard
      title={t('page.details')}
      icon={User}
      aside={t('common:number', { id: customer.id })}
    >
      <dl className="flex flex-col gap-3 text-sm">
        {details.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-words">{value || NONE}</dd>
          </div>
        ))}
      </dl>
    </SectionCard>
  )
}

// The consent for advertising. Only the customer gives it, so here it can
// only be withdrawn.
export function CustomerConsentCard({
  customer: { marketingConsentAt },
  canEdit,
  isPending,
  onWithdraw,
}: {
  customer: Customer
  canEdit: boolean
  isPending: boolean
  onWithdraw: () => void
}) {
  const { t } = useTranslation('customers')
  const { formatMomentDay } = useFormat()
  return (
    <SectionCard
      title={t('columns.consent')}
      icon={Megaphone}
      aside={
        <Badge variant="outline" className="text-muted-foreground pl-1">
          {marketingConsentAt ? (
            <Check className="text-green-600 dark:text-green-400" />
          ) : (
            <Ban />
          )}
          {t(marketingConsentAt ? 'consent.yes' : 'consent.no')}
        </Badge>
      }
    >
      <div className="flex flex-col items-start gap-3 text-sm">
        {marketingConsentAt ? (
          <>
            <span>
              {t('page.consentSince', {
                date: formatMomentDay(marketingConsentAt),
              })}
            </span>
            {canEdit && (
              <Button
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={onWithdraw}
              >
                {t('page.withdraw')}
              </Button>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">{t('page.noConsent')}</p>
        )}
      </div>
    </SectionCard>
  )
}
