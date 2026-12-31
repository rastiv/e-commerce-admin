// The demo shop's promo codes: one of each kind and in each status. The
// restore moves their dates together with the orders', so the current ones
// stay current. How often each is used comes from the orders (seed/orders.ts).
import type { CustomerSegment } from 'shopdesk-shared/customers'
import type { DiscountType } from 'shopdesk-shared/discounts'

export type SeedDiscount = {
  id: number
  code: string
  description: string
  type: DiscountType
  value: number
  minTotal: number | null
  segments: Array<CustomerSegment>
  startsAt: string | null
  endsAt: string | null
  maxUses: number | null
  oncePerCustomer: boolean
  isActive: boolean
  createdAt: string
  updatedAt: string
}

const discounts: Array<
  Pick<SeedDiscount, 'code' | 'description' | 'type' | 'value' | 'createdAt'> &
    Partial<SeedDiscount>
> = [
  {
    code: 'WELCOME10',
    description: 'For a first order, in the welcome email',
    type: 'percent',
    value: 10,
    segments: ['no_orders'],
    oncePerCustomer: true,
    createdAt: '2026-02-01T08:00:00.000Z',
  },
  {
    code: 'VIP15',
    description: 'A thank you to the best customers',
    type: 'percent',
    value: 15,
    minTotal: 10000,
    segments: ['vip'],
    createdAt: '2026-04-01T08:00:00.000Z',
  },
  {
    code: 'SUMMER10',
    description: 'The summer campaign',
    type: 'percent',
    value: 10,
    minTotal: 5000,
    startsAt: '2026-06-15T00:00:00.000Z',
    endsAt: '2026-09-01T00:00:00.000Z',
    createdAt: '2026-06-08T08:00:00.000Z',
  },
  {
    code: 'COMEBACK20',
    description: 'To win back customers with no order for half a year',
    type: 'percent',
    value: 20,
    segments: ['lapsed'],
    oncePerCustomer: true,
    createdAt: '2026-08-03T08:00:00.000Z',
  },
  {
    code: 'FIRST25',
    description: 'For the first 25 orders of the autumn collection',
    type: 'amount',
    value: 1500,
    minTotal: 8000,
    startsAt: '2026-09-15T00:00:00.000Z',
    maxUses: 25,
    oncePerCustomer: true,
    createdAt: '2026-09-10T08:00:00.000Z',
  },
  {
    code: 'BLACK20',
    description: 'Black Friday',
    type: 'percent',
    value: 20,
    startsAt: '2026-11-26T00:00:00.000Z',
    endsAt: '2026-12-01T00:00:00.000Z',
    maxUses: 200,
    oncePerCustomer: true,
    createdAt: '2026-11-16T08:00:00.000Z',
  },
  {
    code: 'GIFT5',
    description: 'A small gift for the holidays',
    type: 'amount',
    value: 500,
    minTotal: 5000,
    startsAt: '2026-12-10T00:00:00.000Z',
    endsAt: '2027-01-11T00:00:00.000Z',
    maxUses: 100,
    oncePerCustomer: true,
    createdAt: '2026-12-07T08:00:00.000Z',
  },
  {
    code: 'NEWYEAR15',
    description: 'The January sale, for customers who ordered before',
    type: 'percent',
    value: 15,
    segments: ['new', 'regular', 'vip'],
    startsAt: '2027-01-11T00:00:00.000Z',
    endsAt: '2027-02-01T00:00:00.000Z',
    createdAt: '2026-12-21T08:00:00.000Z',
  },
  {
    code: 'PARTNER30',
    description: 'For a sports club. Stopped, as the contract ended.',
    type: 'percent',
    value: 30,
    isActive: false,
    createdAt: '2026-03-02T08:00:00.000Z',
  },
]

export const discountList: Array<SeedDiscount> = discounts.map(
  (discount, index) => ({
    id: index + 1,
    minTotal: null,
    segments: [],
    startsAt: null,
    endsAt: null,
    maxUses: null,
    oncePerCustomer: false,
    isActive: true,
    updatedAt: discount.createdAt,
    ...discount,
  }),
)
