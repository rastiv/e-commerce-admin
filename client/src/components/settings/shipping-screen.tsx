import { useState } from 'react'
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { reorder } from '@atlaskit/pragmatic-drag-and-drop/reorder'
import {
  ArrowDown,
  ArrowUp,
  Ellipsis,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Trash,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  deleteShippingMethod,
  editShippingMethod,
  reorderShippingMethods,
  shippingMethodsQueryOptions,
} from '@/api/shipping-methods'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useListLanguage } from '@/hooks/use-list-language'
import { useMoney } from '@/hooks/use-money'
import { PERMISSIONS } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { SortableItem, useSortableList } from '../common/sortable'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { ShippingDialog } from './shipping-dialog'
import type { ShippingMethod } from '@/types/shipping-method'

const DRAG_TYPE = 'shipping-method'

// The shipping methods in the order a customer sees them
export function ShippingScreen() {
  const { t } = useTranslation(['settings', 'common'])
  const { hasPermission } = useAuth()
  const { formatMoney } = useMoney()
  const apiErrorMessage = useApiErrorMessage()
  const queryClient = useQueryClient()
  const { dialog: confirmDialog, confirm } = useConfirmDialog()
  // The dialog keeps its method while it closes, so it can animate out
  const [dialog, setDialog] = useState<{
    open: boolean
    method?: ShippingMethod
  }>({ open: false })
  const query = shippingMethodsQueryOptions(useListLanguage())
  const { data: methods } = useSuspenseQuery(query)
  const canEdit = hasPermission(PERMISSIONS.EDIT_SETTINGS)

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['shipping-methods'] })
  const onError = (err: unknown) => {
    toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
  }

  // The new order shows at once, and goes back if the API refuses it
  const { mutate: saveOrder } = useMutation({
    mutationFn: (ordered: Array<ShippingMethod>) =>
      reorderShippingMethods(ordered.map(({ id }) => id)),
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey: query.queryKey })
      const previous = queryClient.getQueryData(query.queryKey)
      queryClient.setQueryData(query.queryKey, ordered)
      return { previous }
    },
    onError: (err, _ordered, context) => {
      queryClient.setQueryData(query.queryKey, context?.previous)
      onError(err)
    },
    onSettled: refresh,
  })
  const move = (startIndex: number, finishIndex: number) => {
    if (startIndex === finishIndex) return
    saveOrder(reorder({ list: methods, startIndex, finishIndex }))
  }
  useSortableList(
    DRAG_TYPE,
    methods.map(({ id }) => id),
    move,
  )

  const { mutate: change } = useMutation({
    mutationFn: editShippingMethod,
    onSuccess: () => toast.success(t('toast.updated')),
    onError,
    onSettled: refresh,
  })
  const { mutate: remove } = useMutation({
    mutationFn: deleteShippingMethod,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['languages'] })
      toast.success(t('shipping.deleted'))
    },
    onError,
    onSettled: refresh,
  })

  const handleDelete = async ({ id, name }: ShippingMethod) => {
    const confirmed = await confirm({
      title: t('shipping.deleteTitle'),
      description: <strong className="font-semibold">{name}</strong>,
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
    })
    if (confirmed) remove(id)
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h3 className="text-2xl font-semibold">{t('shipping.title')}</h3>
        {canEdit && (
          <Button onClick={() => setDialog({ open: true })}>
            <Plus className="h-4 w-4" /> {t('shipping.create')}
          </Button>
        )}
      </div>

      {!methods.some(({ isActive }) => isActive) && (
        <p role="status" className="mb-4 text-sm text-amber-600">
          {t('shipping.noneActive')}
        </p>
      )}
      {methods.length > 0 && (
        <ol
          aria-label={t('shipping.title')}
          className="divide-y overflow-hidden rounded-lg border"
        >
          {methods.map((method, index) => (
            <SortableItem
              key={method.id}
              type={DRAG_TYPE}
              id={method.id}
              canDrag={canEdit}
              handleLabel={t('shipping.dragHandle', { name: method.name })}
            >
              <div
                className={cn(
                  'flex min-w-0 flex-1 items-center justify-between gap-3',
                  !method.isActive && 'opacity-60',
                )}
              >
                <div className="min-w-0">
                  <span className="mr-2 font-medium">{method.name}</span>
                  {!method.isActive && (
                    <Badge variant="outline">{t('shipping.inactive')}</Badge>
                  )}
                  {method.description && (
                    <p className="text-muted-foreground text-sm">
                      {method.description}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  {method.price === 0
                    ? t('shipping.free')
                    : formatMoney(method.price)}
                  {method.freeFrom !== null && method.price > 0 && (
                    <p className="text-muted-foreground text-sm">
                      {t('shipping.freeFrom', {
                        total: formatMoney(method.freeFrom),
                      })}
                    </p>
                  )}
                </div>
              </div>
              {canEdit && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        className="data-popup-open:bg-muted text-muted-foreground flex size-8"
                        size="icon"
                      />
                    }
                  >
                    <Ellipsis />
                    <span className="sr-only">
                      {t('shipping.menu', { name: method.name })}
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => setDialog({ open: true, method })}
                    >
                      <Pencil />
                      {t('shipping.actions.edit')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowUp />
                      {t('shipping.actions.moveUp')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={index === methods.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowDown />
                      {t('shipping.actions.moveDown')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        change({ id: method.id, isActive: !method.isActive })
                      }
                    >
                      {method.isActive ? <PowerOff /> : <Power />}
                      {method.isActive
                        ? t('shipping.actions.deactivate')
                        : t('shipping.actions.activate')}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => handleDelete(method)}
                    >
                      <Trash />
                      {t('common:dialog.delete')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </SortableItem>
          ))}
        </ol>
      )}

      {canEdit && (
        <ShippingDialog
          // A fresh form for each method
          key={dialog.method?.id ?? 'new'}
          open={dialog.open}
          onOpenChange={(open) =>
            setDialog((current) => ({ ...current, open }))
          }
          method={dialog.method}
        />
      )}
      {confirmDialog}
    </div>
  )
}
