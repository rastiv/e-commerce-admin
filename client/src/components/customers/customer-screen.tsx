import { useState } from 'react'
import { useInfiniteQuery, useSuspenseQuery } from '@tanstack/react-query'
import { useParams, useRouter } from '@tanstack/react-router'
import { MapPin, Pencil, ShoppingBag } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  LAPSED_DAYS,
  MAX_ADDRESSES,
  VIP_SPENT,
} from 'shopdesk-shared/customers'
import {
  customerQueryOptions,
  editCustomer,
  saveAddresses,
} from '@/api/customers'
import { customerOrdersQueryOptions } from '@/api/orders'
import { useAuth } from '@/context/auth-context'
import { useMoney } from '@/hooks/use-money'
import { PERMISSIONS } from '@/lib/roles'
import { BackButton } from '../common/back-button'
import { SectionCard } from '../common/section-card'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { CustomerAddresses } from './customer-addresses'
import { SegmentBadge, customerName, customerType } from './customer-badges'
import {
  CustomerConsentCard,
  CustomerDetailsCard,
  CustomerFigures,
} from './customer-cards'
import { CustomerDialog } from './customer-dialog'
import { CustomerOrders } from './customer-orders'
import { useCustomerActions } from './use-customer-actions'

export function CustomerScreen() {
  const { t } = useTranslation(['customers', 'common'])
  const { customerId } = useParams({
    from: '/_protected/customers/$customerId',
  })
  const { data: customer } = useSuspenseQuery(
    customerQueryOptions(Number(customerId)),
  )
  const router = useRouter()
  const { hasPermission } = useAuth()
  const { formatMoney } = useMoney()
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

  const { save, isPending, handleDelete, isDeleting, handleWithdraw, dialog } =
    useCustomerActions(customer)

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

      <CustomerFigures customer={customer} />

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
              customer.registeredAt &&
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
          <CustomerDetailsCard customer={customer} />
          <CustomerConsentCard
            customer={customer}
            canEdit={canEdit}
            isPending={isPending}
            onWithdraw={handleWithdraw}
          />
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
      {dialog}
    </div>
  )
}
