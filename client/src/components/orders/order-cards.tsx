import { Link } from '@tanstack/react-router'
import { Truck, User } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { isReturnOver } from 'shopdesk-shared/orders'
import { useAuth } from '@/context/auth-context'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { PERMISSIONS } from '@/lib/roles'
import { SectionCard } from '../common/section-card'
import { orderCustomer } from './use-orders-table-columns'
import type { OrderDetails } from '@/types/order'

// Who ordered, with a link for a role that may see the customers
export function OrderCustomerCard({ order }: { order: OrderDetails }) {
  const { t } = useTranslation(['orders', 'common'])
  const { hasPermission } = useAuth()
  const name = orderCustomer(order)
  return (
    <SectionCard
      title={t('columns.customer')}
      icon={User}
      aside={t('common:number', { id: order.customerId })}
    >
      <div className="flex flex-col items-start gap-1 text-sm">
        {hasPermission(PERMISSIONS.VIEW_CUSTOMERS) ? (
          <Link
            to="/customers/$customerId"
            params={{ customerId: String(order.customerId) }}
            className="font-medium hover:underline"
          >
            {name}
          </Link>
        ) : (
          <span className="font-medium">{name}</span>
        )}
        <span className="break-all">{order.email}</span>
        {order.phone && <span>{order.phone}</span>}
      </div>
    </SectionCard>
  )
}

// Where it goes, and until when it can be returned
export function OrderDeliveryCard({ order }: { order: OrderDetails }) {
  const { t } = useTranslation('orders')
  const { countryLabel } = useLabels()
  const { formatDateTime } = useFormat()
  return (
    <SectionCard
      title={t('page.delivery')}
      icon={Truck}
      aside={order.shippingName}
    >
      <div className="flex flex-col gap-1 text-sm">
        {order.address && <span>{order.address}</span>}
        <span>
          {[order.postalCode, order.city].filter(Boolean).join(' ')},{' '}
          {countryLabel(order.country)}
        </span>
        {order.returnUntil && order.status !== 'returned' && (
          <span className="text-muted-foreground mt-2">
            {t(isReturnOver(order) ? 'page.returnOver' : 'page.returnUntil', {
              date: formatDateTime(order.returnUntil),
            })}
          </span>
        )}
      </div>
    </SectionCard>
  )
}
