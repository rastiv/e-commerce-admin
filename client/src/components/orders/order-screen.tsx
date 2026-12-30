import { useState } from 'react'
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import {
  ArrowLeft,
  History,
  Package,
  StickyNote,
  Truck,
  User,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NEXT_STATUSES, canReturn, isReturnOver } from 'shopdesk-shared/orders'
import { toast } from 'sonner'
import {
  deleteOrder,
  editOrderNote,
  orderQueryOptions,
  returnOrderItems,
  setOrderStatus,
  settleOrder,
} from '@/api/orders'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { useListLanguage } from '@/hooks/use-list-language'
import { useMoneyIn } from '@/hooks/use-money'
import { lastListSearch } from '@/lib/last-list'
import { PERMISSIONS } from '@/lib/roles'
import { Button } from '../ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import {
  METHOD_ICONS,
  OrderPaymentBadge,
  OrderStatusBadge,
} from './order-badges'
import { OrderHistory } from './order-history'
import { OrderItems } from './order-items'
import { OrderNote } from './order-note'
import { OrderReturnDialog } from './order-return-dialog'
import { OrderTotals } from './order-totals'
import { orderCustomer } from './use-orders-table-columns'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { OrderStatus } from 'shopdesk-shared/orders'

// The statuses that a button leads to. An order becomes returned, in part or
// whole, by the return of its items.
type NextStatus = Exclude<
  OrderStatus,
  'new' | 'returned' | 'partially_returned'
>

// A card with its title in a band of its own, over a light gradient and a
// faded icon of what the card is about. Both are gray, as color on this page
// tells the status.
function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <Card className="from-foreground/8 relative isolate gap-4 overflow-hidden bg-linear-to-bl to-transparent to-50% pt-0 pb-5">
      <Icon
        aria-hidden
        strokeWidth={1.5}
        className="text-foreground pointer-events-none absolute top-2 right-4 -z-10 size-9 opacity-20"
      />
      <CardHeader className="bg-foreground/3 border-b px-5 py-3.5 [.border-b]:pb-3.5">
        <CardTitle className="text-lg leading-6">
          <h4>{title}</h4>
        </CardTitle>
      </CardHeader>
      <CardContent className="px-5">{children}</CardContent>
    </Card>
  )
}

export function OrderScreen() {
  const { t } = useTranslation(['orders', 'common'])
  const { orderId } = useParams({ from: '/_protected/orders/$orderId' })
  const { data: order } = useSuspenseQuery(
    orderQueryOptions(Number(orderId), useListLanguage()),
  )
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const { hasPermission } = useAuth()
  const { countryLabel } = useLabels()
  const { formatDateTime } = useFormat()
  const formatMoney = useMoneyIn(order.currency)
  const { dialog: confirmDialog, confirm } = useConfirmDialog()
  const [isReturning, setIsReturning] = useState(false)

  const canEdit = hasPermission(PERMISSIONS.EDIT_ORDER)
  const canDelete =
    hasPermission(PERMISSIONS.DELETE_ORDER) &&
    order.status === 'cancelled' &&
    order.balance === 0
  const nextStatuses = NEXT_STATUSES[order.status] as ReadonlyArray<NextStatus>
  const name = orderCustomer(order)

  // One at a time, whichever it is. The buttons wait until the order is
  // loaded again.
  const { mutate, isPending } = useMutation({
    mutationFn: (change: () => Promise<void>) => change(),
    onSuccess: () => toast.success(t('toast.updated')),
    onError: (error) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(error) }))
    },
    // Also after an error, such as a change by someone else
    onSettled: () => {
      // The stock changes too
      queryClient.invalidateQueries({ queryKey: ['products'], type: 'all' })
      queryClient.invalidateQueries({ queryKey: ['orders'], type: 'all' })
      return queryClient.invalidateQueries({ queryKey: ['order', order.id] })
    },
  })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: () => deleteOrder(order.id),
    onSuccess: () => {
      toast.success(t('toast.deleted'))
      queryClient.invalidateQueries({ queryKey: ['orders'], type: 'all' })
      return navigate({
        to: '/orders',
        search: lastListSearch('/orders') as never,
      })
    },
    onError: (error) => {
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(error) }))
    },
  })

  // No step can be taken back, so each says what follows
  const ask = (
    title: string,
    lines: Array<string>,
    confirmText: string,
    variant?: 'destructive',
  ) =>
    confirm({
      title,
      description: (
        <>
          {lines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </>
      ),
      cancelText: t('confirm.back'),
      confirmText,
      variant,
    })

  const handleStatus = async (status: NextStatus) => {
    const isCancel = status === 'cancelled'
    // The variants that are deleted have no stock to go back to
    const count = order.items
      .filter(({ variantId }) => variantId !== null)
      .reduce((sum, { quantity }) => sum + quantity, 0)
    const paid = order.paidTotal - order.refundedTotal
    const lines = isCancel
      ? [
          ...(count > 0 ? [t('confirm.cancelled.stock', { count })] : []),
          ...(paid > 0
            ? [t('confirm.cancelled.refund', { amount: formatMoney(paid) })]
            : []),
          t('confirm.final'),
        ]
      : [
          status === 'delivered'
            ? t('confirm.delivered.description', { count: order.returnDays })
            : t(`confirm.${status}.description`),
          t('confirm.noWayBack'),
        ]
    const confirmed = await ask(
      t(`confirm.${status}.title`),
      lines,
      t(`next.${status}`),
      isCancel ? 'destructive' : undefined,
    )
    if (confirmed) mutate(() => setOrderStatus(order, status))
  }

  const amount = formatMoney(Math.abs(order.balance))
  const settleLabel =
    order.balance > 0 ? t('next.pay') : t('next.refund', { amount })
  const handleSettle = async () => {
    const action = order.balance > 0 ? 'pay' : 'refund'
    const confirmed = await ask(
      t(`confirm.${action}.title`),
      [t(`confirm.${action}.description`, { amount }), t('confirm.final')],
      settleLabel,
    )
    if (confirmed) mutate(() => settleOrder(order, action))
  }

  const handleDelete = async () => {
    const confirmed = await ask(
      t('delete.title'),
      [`${t('name', { id: order.id })}, ${name}`, t('confirm.final')],
      t('common:dialog.delete'),
      'destructive',
    )
    if (confirmed) remove()
  }

  const isOver = isReturnOver(order)

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <Link
        to="/orders"
        search={lastListSearch('/orders') as never}
        className="-mb-2 flex items-center gap-2 self-start text-sm font-medium hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('title')}
      </Link>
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

        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <>
              {nextStatuses.includes('cancelled') && (
                <Button
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handleStatus('cancelled')}
                >
                  {t('next.cancelled')}
                </Button>
              )}
              {canReturn(order.status) && !isOver && (
                <Button
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setIsReturning(true)}
                >
                  {t('next.return')}
                </Button>
              )}
              {order.balance !== 0 && (
                <Button
                  variant="outline"
                  disabled={isPending}
                  onClick={handleSettle}
                >
                  {settleLabel}
                </Button>
              )}
              {nextStatuses
                .filter((status) => status !== 'cancelled')
                .map((status) => (
                  <Button
                    key={status}
                    disabled={isPending}
                    onClick={() => handleStatus(status)}
                  >
                    {t(`next.${status}`)}
                  </Button>
                ))}
            </>
          )}
          {canDelete && (
            <Button
              variant="destructive"
              disabled={isDeleting}
              onClick={handleDelete}
            >
              {t('common:dialog.delete')}
            </Button>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Section title={t('page.items')} icon={Package}>
            <OrderItems order={order} />
            <OrderTotals order={order} />
          </Section>
          <Section title={t('page.history')} icon={History}>
            <OrderHistory order={order} />
          </Section>
        </div>

        <div className="flex flex-col gap-6">
          <Section title={t('columns.customer')} icon={User}>
            <div className="flex flex-col items-start gap-1 text-sm">
              {hasPermission(PERMISSIONS.EDIT_CUSTOMER) ? (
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
          </Section>
          <Section title={t('page.delivery')} icon={Truck}>
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{order.shippingName}</span>
              {order.address && <span>{order.address}</span>}
              <span>
                {[order.postalCode, order.city].filter(Boolean).join(' ')},{' '}
                {countryLabel(order.country)}
              </span>
              {order.returnUntil && order.status !== 'returned' && (
                <span className="text-muted-foreground mt-2">
                  {t(isOver ? 'page.returnOver' : 'page.returnUntil', {
                    date: formatDateTime(order.returnUntil),
                  })}
                </span>
              )}
            </div>
          </Section>
          <Section
            title={t('columns.payment')}
            icon={METHOD_ICONS[order.paymentMethod]}
          >
            <OrderPaymentBadge order={order} />
          </Section>
          <Section title={t('page.note')} icon={StickyNote}>
            <OrderNote
              // A saved note, or one that someone else changed
              key={order.note}
              note={order.note}
              canEdit={canEdit}
              isPending={isPending}
              onSave={(note) => mutate(() => editOrderNote(order, note))}
            />
          </Section>
        </div>
      </div>

      {canEdit && (
        <OrderReturnDialog
          open={isReturning}
          onClose={() => setIsReturning(false)}
          order={order}
          isPending={isPending}
          onReturn={(items) =>
            mutate(async () => {
              await returnOrderItems(order, items)
              // Before the order is loaded again, which changes the rows
              setIsReturning(false)
            })
          }
        />
      )}
      {confirmDialog}
    </div>
  )
}
