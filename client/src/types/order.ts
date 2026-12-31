import type { Currency } from 'shopdesk-shared/currencies'
import type { Color } from 'shopdesk-shared/colors'
import type {
  OrderEvent,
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
  // The promo code it was made with
  discountCode: string | null
  // How many pieces, over all the items
  itemCount: number
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
}

export type OrderItem = {
  id: number
  // null once the variant, or the whole product, is deleted
  variantId: number | null
  productId: number | null
  // As they were when it was ordered
  name: string
  sku: string
  color: Color | null
  size: string | null
  price: number
  quantity: number
  returnedQuantity: number
}

// One step of the history
export type OrderEventEntry = {
  id: number
  type: OrderEvent
  // null for the customer or the shop itself, such as a card payment
  userName: string | null
  details: {
    amount?: number
    items?: Array<{ sku: string; quantity: number }>
    fields?: Array<string>
  } | null
  createdAt: string
}

export type OrderDetails = Omit<Order, 'itemCount'> & {
  // Sent back with each change, which is refused if the order has a newer one
  version: number
  phone: string | null
  country: string
  city: string
  postalCode: string | null
  address: string | null
  shippingName: string
  // In hundredths of a percent, included in the prices
  vatRate: number
  itemsTotal: number
  shippingPrice: number
  paymentFee: number
  // What the code took off the items
  discountTotal: number
  paidTotal: number
  refundedTotal: number
  returnDays: number
  deliveredAt: string | null
  // The last moment for a return, or null until it is delivered
  returnUntil: string | null
  note: string | null
  items: Array<OrderItem>
  // From the first to the last
  events: Array<OrderEventEntry>
}
