import type { Currency } from 'shopdesk-shared/currencies'

export type ShopSettings = {
  shopName: string
  email: string
  phone: string
  address: string
  currency: Currency
  // In hundredths of a percent, and the prices include it
  vatRate: number
  vatNumber: string
  cashOnDeliveryActive: boolean
  // In cents
  cashOnDeliveryFee: number
  bankTransferActive: boolean
  bankHolder: string
  // With no spaces
  iban: string
  cardActive: boolean
  // How long an order can be returned after it is delivered
  returnDays: number
  updatedAt: string
}
