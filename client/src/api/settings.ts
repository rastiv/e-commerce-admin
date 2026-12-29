import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Currency } from 'shopdesk-shared/currencies'
import type { ShopSettings } from '@/types/settings'

// The texts that may be missing, which the API sends as null
type OptionalText =
  'email' | 'phone' | 'address' | 'vatNumber' | 'bankHolder' | 'iban'
type ApiSettings = Omit<ShopSettings, OptionalText> &
  Record<OptionalText, string | null>

const fromApiSettings = (settings: ApiSettings): ShopSettings => ({
  ...settings,
  email: settings.email ?? '',
  phone: settings.phone ?? '',
  address: settings.address ?? '',
  vatNumber: settings.vatNumber ?? '',
  bankHolder: settings.bankHolder ?? '',
  iban: settings.iban ?? '',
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

// Only the sent keys change, so each page sends its own
export const editSettings = async (
  values: Partial<Omit<ShopSettings, 'updatedAt'>>,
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
