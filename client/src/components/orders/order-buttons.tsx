import { useTranslation } from 'react-i18next'
import { NEXT_STATUSES, canReturn, isReturnOver } from 'shopdesk-shared/orders'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { Button } from '../ui/button'
import type { OrderDetails } from '@/types/order'
import type { NextStatus, OrderActions } from './use-order-actions'

type OrderButtonsProps = {
  order: OrderDetails
  actions: OrderActions
  onReturn: () => void
}

// The actions that the order and the user's role allow
export function OrderButtons({
  order,
  actions: {
    isPending,
    isDeleting,
    settleLabel,
    handleStatus,
    handleSettle,
    handleDelete,
  },
  onReturn,
}: OrderButtonsProps) {
  const { t } = useTranslation(['orders', 'common'])
  const { hasPermission } = useAuth()
  const canEdit = hasPermission(PERMISSIONS.EDIT_ORDER)
  const canSettle = hasPermission(PERMISSIONS.SETTLE_PAYMENTS)
  const canDelete =
    hasPermission(PERMISSIONS.DELETE_ORDER) &&
    order.status === 'cancelled' &&
    order.balance === 0
  const nextStatuses = NEXT_STATUSES[order.status] as ReadonlyArray<NextStatus>

  return (
    <div className="flex flex-wrap gap-2">
      {canEdit && nextStatuses.includes('cancelled') && (
        <Button
          variant="outline"
          disabled={isPending}
          onClick={() => handleStatus('cancelled')}
        >
          {t('next.cancelled')}
        </Button>
      )}
      {canEdit && canReturn(order.status) && !isReturnOver(order) && (
        <Button variant="outline" disabled={isPending} onClick={onReturn}>
          {t('next.return')}
        </Button>
      )}
      {canSettle && order.balance !== 0 && (
        <Button variant="outline" disabled={isPending} onClick={handleSettle}>
          {settleLabel}
        </Button>
      )}
      {canEdit &&
        nextStatuses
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
  )
}
