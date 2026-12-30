import type { Currency } from 'shopdesk-shared/currencies'
import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from 'shopdesk-shared/orders'

// An order as the list has it. All amounts are in whole cents of its own
// currency, which may no longer be the shop's.
export type Order = {
  id: number
  customerId: number
  firstName: string
  lastName: string
  email: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  total: number
  returnedTotal: number
  // Above 0 is still to be paid, and below 0 is to be refunded
  balance: number
  // Delivered, paid, and past the time for a return
  isCompleted: boolean
  currency: Currency
  // How many pieces, over all the items
  itemCount: number
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
}
