import { useState } from 'react'
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { useNavigate, useParams, useRouter } from '@tanstack/react-router'
import {
  Ban,
  Check,
  MapPin,
  Megaphone,
  Pencil,
  ShoppingBag,
  User,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  LAPSED_DAYS,
  MAX_ADDRESSES,
  VIP_SPENT,
} from 'shopdesk-shared/customers'
import { toast } from 'sonner'
import {
  customerQueryOptions,
  deleteCustomer,
  editCustomer,
  saveAddresses,
  withdrawConsent,
} from '@/api/customers'
import { customerOrdersQueryOptions } from '@/api/orders'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { useMoney } from '@/hooks/use-money'
import { lastListSearch } from '@/lib/last-list'
import { PERMISSIONS } from '@/lib/roles'
import { BackButton } from '../common/back-button'
import { SectionCard } from '../common/section-card'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { CustomerAddresses } from './customer-addresses'
import { SegmentBadge, customerName, customerType } from './customer-badges'
import { CustomerDialog } from './customer-dialog'
import { CustomerOrders } from './customer-orders'
import type { CustomerWithAddresses } from '@/types/customers'

const NONE = '–'

export function CustomerScreen() {
  const { t } = useTranslation(['customers', 'common'])
  const { customerId } = useParams({
    from: '/_protected/customers/$customerId',
  })
  const query = customerQueryOptions(Number(customerId))
  const { data: customer } = useSuspenseQuery(query)
  const router = useRouter()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const { hasPermission } = useAuth()
  const { genderLabel } = useLabels()
  const { formatMomentDay, formatISODate, formatNumber } = useFormat()
  const { formatMoney } = useMoney()
  const { dialog: confirmDialog, confirm } = useConfirmDialog()
  const [isEditing, setIsEditing] = useState(false)

  const name = customerName(customer)
  const canEdit = hasPermission(PERMISSIONS.EDIT_CUSTOMER)
  const canViewOrders = hasPermission(PERMISSIONS.VIEW_ORDERS)
  // A customer with any order, also a cancelled one, cannot be deleted
  const { data: orders } = useInfiniteQuery({
    ...customerOrdersQueryOptions(customer.id),
    enabled: canViewOrders,
  })
  const canDelete =
    hasPermission(PERMISSIONS.DELETE_CUSTOMER) && orders?.pages[0].total === 0

  const { mutateAsync, isPending } = useMutation({
    mutationFn: (change: () => Promise<CustomerWithAddresses>) => change(),
    onSuccess: (changed) => {
      queryClient.setQueryData(query.queryKey, changed)
      queryClient.invalidateQueries({ queryKey: ['customers'], type: 'all' })
      toast.success(t('toast.updated'))
    },
    onError: (error) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(error) }))
    },
  })
  // Whether the change went well, so a dialog stays open when it did not
  const save = (change: () => Promise<CustomerWithAddresses>) =>
    mutateAsync(change).then(
      () => true,
      () => false,
    )

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: () => deleteCustomer(customer.id),
    onSuccess: () => {
      toast.success(t('toast.deleted'))
      queryClient.invalidateQueries({ queryKey: ['customers'], type: 'all' })
      return navigate({
        to: '/customers',
        search: lastListSearch('/customers') as never,
      })
    },
    onError: (error) => {
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(error) }))
    },
  })

  const handleDelete = async () => {
    const confirmed = await confirm({
      title: t('delete.title'),
      description: (
        <>
          {t('delete.description')}
          <strong className="block font-semibold">{name}</strong>
        </>
      ),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
    })
    if (confirmed) remove()
  }

  const handleWithdraw = async () => {
    const confirmed = await confirm({
      title: t('withdraw.title'),
      description: t('withdraw.description'),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('withdraw.confirm'),
    })
    if (confirmed) save(() => withdrawConsent(customer.id))
  }

  const { lastOrderAt, marketingConsentAt, registeredAt } = customer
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
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <BackButton list="/customers" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-2xl font-semibold">{name}</h3>
            <SegmentBadge segment={customer.segment} />
            {!customer.isActive && (
              <Badge variant="destructive">{t('inactive')}</Badge>
            )}
          </div>
          <span className="text-muted-foreground text-sm">
            {t(customerType(customer))} ·{' '}
            {t(`segmentHints.${customer.segment}`, {
              amount: formatMoney(VIP_SPENT),
              days: LAPSED_DAYS,
            })}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {canDelete && (
            <Button
              variant="outline"
              disabled={isDeleting}
              onClick={handleDelete}
            >
              {t('common:dialog.delete')}
            </Button>
          )}
          {canEdit && (
            <Button onClick={() => setIsEditing(true)}>
              <Pencil />
              {t('actions.edit')}
            </Button>
          )}
        </div>
      </div>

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

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {canViewOrders && (
            <SectionCard
              title={t('columns.orderCount')}
              icon={ShoppingBag}
              aside={
                orders &&
                t('page.ordersTotal', { count: orders.pages[0].total })
              }
            >
              <CustomerOrders customerId={customer.id} />
            </SectionCard>
          )}
          <SectionCard
            title={t('page.addresses')}
            icon={MapPin}
            aside={
              registeredAt &&
              t('page.addressCount', {
                count: customer.addresses.length,
                max: MAX_ADDRESSES,
              })
            }
          >
            <CustomerAddresses
              customer={customer}
              canEdit={canEdit}
              isPending={isPending}
              onSave={(addresses) =>
                save(() => saveAddresses(customer.id, addresses))
              }
            />
          </SectionCard>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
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
                      onClick={handleWithdraw}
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
        </div>
      </div>

      {canEdit && (
        <CustomerDialog
          open={isEditing}
          onClose={() => setIsEditing(false)}
          customer={customer}
          isPending={isPending}
          onSave={async (values) => {
            if (await save(() => editCustomer(customer.id, values))) {
              setIsEditing(false)
              // The name in the breadcrumbs comes from the route's loader
              router.invalidate()
            }
          }}
        />
      )}
      {confirmDialog}
    </div>
  )
}
