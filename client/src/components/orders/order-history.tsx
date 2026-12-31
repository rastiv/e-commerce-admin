import { useTranslation } from 'react-i18next'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { useMoneyIn } from '@/hooks/use-money'
import type { OrderDetails, OrderEventEntry } from '@/types/order'

// The changed fields as the page groups them
const FIELD_GROUPS = {
  items: 'items',
  firstName: 'recipient',
  lastName: 'recipient',
  phone: 'recipient',
  country: 'address',
  city: 'address',
  postalCode: 'address',
  address: 'address',
  shippingMethodId: 'shipping',
  paymentMethod: 'payment',
  note: 'note',
} as const

const isKnownField = (field: string): field is keyof typeof FIELD_GROUPS =>
  field in FIELD_GROUPS

// The API works out that an order is completed and stores no event for it. It
// happens when the time for a return ends, or with a later payment.
const completedAt = (order: OrderDetails) =>
  order.isCompleted && order.returnUntil
    ? order.events
        .filter(({ type }) => type === 'paid' || type === 'refunded')
        .map(({ createdAt }) => createdAt)
        .reduce((a, b) => (a > b ? a : b), order.returnUntil)
    : null

// When the last step was
export const lastStepAt = (order: OrderDetails) =>
  [...order.events.map(({ createdAt }) => createdAt), completedAt(order)]
    .filter((at) => at !== null)
    .reduce((a, b) => (a > b ? a : b), order.createdAt)

function EventDetails({
  event: { type, details },
  order,
}: {
  event: OrderEventEntry
  order: OrderDetails
}) {
  const { t } = useTranslation('orders')
  const { colorLabel } = useLabels()
  const formatMoney = useMoneyIn(order.currency)
  if (!details) return null

  if (type === 'edited') {
    const groups = new Set(
      (details.fields ?? []).filter(isKnownField).map((f) => FIELD_GROUPS[f]),
    )
    return [...groups].map((group) => t(`fields.${group}`)).join(', ')
  }
  return (
    <>
      {details.amount !== undefined && <p>{formatMoney(details.amount)}</p>}
      {details.items?.map(({ sku, quantity }) => {
        const item = order.items.find((other) => other.sku === sku)
        const name = item
          ? [item.name, item.color && colorLabel(item.color), item.size]
              .filter(Boolean)
              .join(', ')
          : sku
        return (
          <p key={sku}>
            {quantity} × {name}
          </p>
        )
      })}
    </>
  )
}

// What happened to the order, the last step first
export function OrderHistory({ order }: { order: OrderDetails }) {
  const { t } = useTranslation('orders')
  const { formatDateTime } = useFormat()
  const completed = completedAt(order)

  const steps = order.events.map((event) => ({
    key: String(event.id),
    title: t(`events.${event.type}`),
    by: event.userName ?? t('events.byCustomer'),
    at: event.createdAt,
    details: <EventDetails event={event} order={order} />,
  }))
  const all = [
    ...steps,
    ...(completed
      ? [
          {
            key: 'completed',
            title: t('events.completed'),
            by: null,
            at: completed,
            details: null,
          },
        ]
      : []),
  ]
    // A later note goes after it
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    .reverse()

  return (
    <ol
      aria-label={t('page.history')}
      className="border-border ml-1.5 flex flex-col gap-5 border-l"
    >
      {all.map(({ key, title, by, at, details }) => (
        <li key={key} className="group relative pl-5 text-sm">
          <span
            aria-hidden
            className="bg-muted-foreground group-first:bg-brand absolute top-1.5 -left-[5px] size-2.5 rounded-full"
          />
          <div className="flex flex-wrap justify-between gap-x-4">
            <span className="font-medium">{title}</span>
            <time dateTime={at} className="text-muted-foreground">
              {formatDateTime(at)}
            </time>
          </div>
          <div className="text-muted-foreground">
            {by && <p>{by}</p>}
            {details}
          </div>
        </li>
      ))}
    </ol>
  )
}
