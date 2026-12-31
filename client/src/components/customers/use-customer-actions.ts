import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  customerQueryOptions,
  deleteCustomer,
  withdrawConsent,
} from '@/api/customers'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { lastListSearch } from '@/lib/last-list'
import { customerName } from './customer-badges'
import type { CustomerWithAddresses } from '@/types/customers'

// What can be done with a customer. Deleting and withdrawing the consent ask
// first, in the dialog that the page shows.
export function useCustomerActions(customer: CustomerWithAddresses) {
  const { t } = useTranslation(['customers', 'common'])
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const { dialog, confirm, confirmDelete } = useConfirmDialog()

  const { mutateAsync, isPending } = useMutation({
    mutationFn: (change: () => Promise<CustomerWithAddresses>) => change(),
    onSuccess: (changed) => {
      queryClient.setQueryData(
        customerQueryOptions(customer.id).queryKey,
        changed,
      )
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
    const confirmed = await confirmDelete({
      title: t('delete.title'),
      description: t('delete.description'),
      name: customerName(customer),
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

  return { save, isPending, handleDelete, isDeleting, handleWithdraw, dialog }
}
