import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { History, Package, StickyNote } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  editOrderNote,
  orderQueryOptions,
  returnOrderItems,
} from '@/api/orders'
import { useAuth } from '@/context/auth-context'
import { useFormat } from '@/hooks/use-format'
import { useListLanguage } from '@/hooks/use-list-language'
import { PERMISSIONS } from '@/lib/roles'
import { BackButton } from '../common/back-button'
import { SectionCard } from '../common/section-card'
import {
  METHOD_ICONS,
  OrderPaymentBadge,
  OrderStatusBadge,
} from './order-badges'
import { OrderButtons } from './order-buttons'
import { OrderCustomerCard, OrderDeliveryCard } from './order-cards'
import { OrderHistory, lastStepAt } from './order-history'
import { OrderItems } from './order-items'
import { OrderNote } from './order-note'
import { OrderReturnDialog } from './order-return-dialog'
import { OrderTotals } from './order-totals'
import { useOrderActions } from './use-order-actions'

export function OrderScreen() {
  const { t } = useTranslation(['orders', 'common'])
  const { orderId } = useParams({ from: '/_protected/orders/$orderId' })
  const { data: order } = useSuspenseQuery(
    orderQueryOptions(Number(orderId), useListLanguage()),
  )
  const { hasPermission } = useAuth()
  const { formatAgo, formatDateTime } = useFormat()
  const [isReturning, setIsReturning] = useState(false)

  const canEdit = hasPermission(PERMISSIONS.EDIT_ORDER)
  const actions = useOrderActions(order)
  const { change, isPending } = actions

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <BackButton list="/orders" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-2xl font-semibold">
              {t('name', { id: order.id })}
            </h3>
            <OrderStatusBadge order={order} />
          </div>
          <span className="text-muted-foreground text-sm">
            {formatDateTime(order.createdAt)}
          </span>
        </div>

        <OrderButtons
          order={order}
          actions={actions}
          onReturn={() => setIsReturning(true)}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <SectionCard
            title={t('page.items')}
            icon={Package}
            aside={t('page.pieces', {
              count: order.items.reduce(
                (sum, { quantity }) => sum + quantity,
                0,
              ),
            })}
          >
            <OrderItems order={order} />
            <OrderTotals order={order} />
          </SectionCard>
          <SectionCard
            title={t('page.history')}
            icon={History}
            aside={formatAgo(lastStepAt(order))}
          >
            <OrderHistory order={order} />
          </SectionCard>
        </div>

        <div className="flex flex-col gap-6">
          <OrderCustomerCard order={order} />
          <OrderDeliveryCard order={order} />
          <SectionCard
            title={t('columns.payment')}
            icon={METHOD_ICONS[order.paymentMethod]}
            aside={<OrderPaymentBadge order={order} />}
          >
            <p className="text-sm">
              {t(`paymentMethods.${order.paymentMethod}`)}
            </p>
          </SectionCard>
          <SectionCard title={t('page.note')} icon={StickyNote}>
            <OrderNote
              // A saved note, or one that someone else changed
              key={order.note}
              note={order.note}
              canEdit={canEdit}
              isPending={isPending}
              onSave={(note) => change(() => editOrderNote(order, note))}
            />
          </SectionCard>
        </div>
      </div>

      {canEdit && (
        <OrderReturnDialog
          open={isReturning}
          onClose={() => setIsReturning(false)}
          order={order}
          isPending={isPending}
          onReturn={(items) =>
            change(async () => {
              await returnOrderItems(order, items)
              // Before the order is loaded again, which changes the rows
              setIsReturning(false)
            })
          }
        />
      )}
      {actions.dialog}
    </div>
  )
}
