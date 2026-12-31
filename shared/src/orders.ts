// What an order goes through, and what is paid for it. The client shows the
// same rules that the API enforces.

export const ORDER_STATUSES = [
  'new',
  'processing',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'partially_returned',
  'returned',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

// Where a status may be changed to by hand. An order becomes returned, in
// part or whole, by returning its items.
export const NEXT_STATUSES: Record<OrderStatus, ReadonlyArray<OrderStatus>> = {
  new: ['processing', 'cancelled'],
  processing: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  partially_returned: [],
  returned: [],
}

// A customer may try the items at the courier and keep only some, so an
// order can be returned before it counts as delivered
const RETURNABLE: ReadonlyArray<OrderStatus> = [
  'shipped',
  'delivered',
  'partially_returned',
]
export const canReturn = (status: OrderStatus) => RETURNABLE.includes(status)

// How many days a customer has to return an order, from the day they get
// it. The settings hold the shop's number, and an order keeps the one it was
// made with.
export const DEFAULT_RETURN_DAYS = 15
export const MAX_RETURN_DAYS = 365

const DAY = 24 * 60 * 60 * 1000

type Delivered = { deliveredAt: string | null; returnDays: number }

// The last moment for a return, or null for an order not yet delivered
export const returnUntil = ({ deliveredAt, returnDays }: Delivered) =>
  deliveredAt === null
    ? null
    : new Date(Date.parse(deliveredAt) + returnDays * DAY).toISOString()

export const isReturnOver = (order: Delivered, now = new Date()) => {
  const until = returnUntil(order)
  return until !== null && until < now.toISOString()
}

// What happens to an order, one entry each in its history
export const ORDER_EVENTS = [
  'created',
  'edited',
  'processing',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
  'paid',
  'refunded',
] as const
export type OrderEvent = (typeof ORDER_EVENTS)[number]

// As in the settings, a fixed list
// The events that move money, which are the journal of payments
export const PAYMENT_EVENTS = ['paid', 'refunded'] as const
export type PaymentEvent = (typeof PAYMENT_EVENTS)[number]

export const PAYMENT_METHODS = [
  'cash_on_delivery',
  'bank_transfer',
  'card',
] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_STATUSES = [
  'unpaid',
  'paid',
  'partially_refunded',
  'refunded',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

// What a list of orders filters by: the statuses, and the orders that the shop
// still owes money for, such as after a return. Those keep their status, so
// they are also among the paid ones.
export const PAYMENT_STATUS_FILTERS = [
  ...PAYMENT_STATUSES,
  'refund_due',
] as const
export type PaymentStatusFilter = (typeof PAYMENT_STATUS_FILTERS)[number]

// All in whole cents
export type OrderMoney = {
  status: OrderStatus
  // The items, the shipping and the payment fee
  total: number
  // The price of the returned items
  returnedTotal: number
  // All that the customer paid, and all that was given back
  paidTotal: number
  refundedTotal: number
}

// What the customer owes for what they keep. The shipping and the payment
// fee stay due after a partial return, but not when everything comes back.
export const amountDue = ({
  status,
  total,
  returnedTotal,
}: Pick<OrderMoney, 'status' | 'total' | 'returnedTotal'>) =>
  status === 'cancelled' || status === 'returned' ? 0 : total - returnedTotal

// Above 0 is still to be paid, and below 0 is to be refunded
export const orderBalance = (order: OrderMoney) =>
  amountDue(order) - (order.paidTotal - order.refundedTotal)

export const paymentStatusOf = (order: OrderMoney): PaymentStatus => {
  if (order.paidTotal === 0 || orderBalance(order) > 0) return 'unpaid'
  if (order.refundedTotal === 0) return 'paid'
  return order.refundedTotal >= order.paidTotal
    ? 'refunded'
    : 'partially_refunded'
}

// Nothing more can happen to it: it was delivered, the time for a return is
// over, and nobody owes anything. Worked out and not stored, as it comes
// with time and not with a change. A cancelled or a wholly returned order has
// a status of its own.
export const isCompleted = (order: OrderMoney & Delivered, now = new Date()) =>
  (order.status === 'delivered' || order.status === 'partially_returned') &&
  isReturnOver(order, now) &&
  orderBalance(order) === 0

// What a list of orders filters by: the statuses, and completed, which people
// see as one more. A completed order is then no longer among the delivered.
export const ORDER_STATUS_FILTERS = [
  'new',
  'processing',
  'packed',
  'shipped',
  'delivered',
  'completed',
  'cancelled',
  'partially_returned',
  'returned',
] as const satisfies ReadonlyArray<OrderStatus | 'completed'>
export type OrderStatusFilter = (typeof ORDER_STATUS_FILTERS)[number]
