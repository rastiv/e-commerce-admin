import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Currency } from 'shopdesk-shared/currencies'
import type { SettingsFormType } from '@/schemas/settings-form'
import type { ShopSettings } from '@/types/settings'

// The settings as the API sends them: a missing value is null
type ApiSettings = Omit<ShopSettings, 'email' | 'phone' | 'address'> & {
  email: string | null
  phone: string | null
  address: string | null
}

const fromApiSettings = (settings: ApiSettings): ShopSettings => ({
  ...settings,
  email: settings.email ?? '',
  phone: settings.phone ?? '',
  address: settings.address ?? '',
})

export const settingsQueryOptions = () =>
  queryOptions({
    queryKey: ['settings'],
    queryFn: async () => {
      const { data } = await apiClient.get<{ settings: ApiSettings }>(
        '/settings',
      )
      return fromApiSettings(data.settings)
    },
  })

export const editSettings = async (
  values: SettingsFormType,
): Promise<ShopSettings> => {
  const { data } = await apiClient.patch<{ settings: ApiSettings }>(
    '/settings',
    values,
  )
  return fromApiSettings(data.settings)
}

// The currency has a route of its own, as every role sees prices, while the
// settings need a permission
export const currencyQueryOptions = () =>
  queryOptions({
    queryKey: ['currency'],
    queryFn: async () => {
      const { data } = await apiClient.get<{ currency: Currency }>(
        '/settings/currency',
      )
      return data.currency
    },
    // It hardly ever changes, and saving the settings updates it here
    staleTime: 5 * 60 * 1000,
  })
