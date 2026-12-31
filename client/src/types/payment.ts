import type { Currency } from 'shopdesk-shared/currencies'
import type { PaymentEvent, PaymentMethod } from 'shopdesk-shared/orders'

// One row of the journal: money that came in or was given back
export type Payment = {
  id: number
  orderId: number
  customerId: number
  firstName: string
  lastName: string
  type: PaymentEvent
  paymentMethod: PaymentMethod
  // In whole cents and always above 0: the type says which way it went
  amount: number
  // The order's own, which may no longer be the shop's
  currency: Currency
  // In hundredths of a percent
  vatRate: number
  // The part of the amount that is VAT
  vat: number
  // null for the customer, such as a card payment
  userName: string | null
  createdAt: string // ISO 8601 timestamp
}

// Of all that matches the filters, for one currency
export type PaymentTotals = {
  currency: Currency
  received: number
  refunded: number
  net: number
  // The part of the net that is VAT
  vat: number
}
