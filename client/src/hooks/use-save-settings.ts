import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  currencyQueryOptions,
  editSettings,
  settingsQueryOptions,
} from '@/api/settings'
import { useApiErrorMessage } from './use-api-error-message'
import type { ShopSettings } from '@/types/settings'

// Saves the settings of one page. The other pages, and the prices, then
// show the new ones too.
export function useSaveSettings(onSaved: (settings: ShopSettings) => void) {
  const { t } = useTranslation('settings')
  const apiErrorMessage = useApiErrorMessage()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: editSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(settingsQueryOptions().queryKey, saved)
      queryClient.setQueryData(currencyQueryOptions().queryKey, saved.currency)
      onSaved(saved)
      toast.success(t('toast.updated'))
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
  })
}
