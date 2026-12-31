import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { deleteOrder, setOrderStatus, settleOrder } from '@/api/orders'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useMoneyIn } from '@/hooks/use-money'
import { lastListSearch } from '@/lib/last-list'
import { orderCustomer } from './use-orders-table-columns'
import type { OrderStatus } from 'shopdesk-shared/orders'
import type { OrderDetails } from '@/types/order'

// The statuses that a button leads to. An order becomes returned, in part or
// whole, by the return of its items.
export type NextStatus = Exclude<
  OrderStatus,
  'new' | 'returned' | 'partially_returned'
>

// What can be done with an order. Each action asks first, in the dialog that
// the page shows.
export function useOrderActions(order: OrderDetails) {
  const { t } = useTranslation(['orders', 'common'])
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const formatMoney = useMoneyIn(order.currency)
  const { dialog, confirm } = useConfirmDialog()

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
      // The stock and the customer's figures change too
      queryClient.invalidateQueries({ queryKey: ['customers'], type: 'all' })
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
      [
        `${t('name', { id: order.id })}, ${orderCustomer(order)}`,
        t('confirm.final'),
      ],
      t('common:dialog.delete'),
      'destructive',
    )
    if (confirmed) remove()
  }

  return {
    // Makes a change that needs no question
    change: mutate,
    isPending,
    handleStatus,
    handleSettle,
    settleLabel,
    handleDelete,
    isDeleting,
    dialog,
  }
}

export type OrderActions = ReturnType<typeof useOrderActions>
