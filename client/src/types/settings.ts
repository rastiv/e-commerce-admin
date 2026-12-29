import type { Currency } from 'shopdesk-shared/currencies'

export type ShopSettings = {
  shopName: string
  email: string
  phone: string
  address: string
  currency: Currency
  updatedAt: string
}
