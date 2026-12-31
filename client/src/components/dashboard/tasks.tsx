import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronRight, PackageMinus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { tasksQueryOptions } from '@/api/dashboard'
import { useFormat } from '@/hooks/use-format'
import { cn } from '@/lib/utils'
import { OrderStatusIcon, PaymentStatusIcon } from '../orders/order-badges'
import type { ReactNode } from 'react'
import type {
  OrdersPageSearchType,
  ProductsPageSearchType,
} from '@/types/search'

type Task = {
  key: 'new' | 'processing' | 'packed' | 'refundDue' | 'lowStock'
  icon: ReactNode
  count: number | undefined
} & (
  | { to: '/orders'; search: OrdersPageSearchType }
  | { to: '/products'; search: ProductsPageSearchType }
)

// What waits for someone today, whatever the period below. Each number leads
// to the list with the filter that gives it.
export function Tasks() {
  const { t } = useTranslation('dashboard')
  const { formatNumber } = useFormat()
  const { data, isError } = useQuery(tasksQueryOptions())
  // The page still has the sales, whose own error says what went wrong
  if (isError) return null

  const tasks: Array<Task> = [
    {
      key: 'new',
      icon: <OrderStatusIcon status="new" />,
      count: data?.orders.new,
      to: '/orders',
      search: { status: 'new' },
    },
    {
      key: 'processing',
      icon: <OrderStatusIcon status="processing" />,
      count: data?.orders.processing,
      to: '/orders',
      search: { status: 'processing' },
    },
    {
      key: 'packed',
      icon: <OrderStatusIcon status="packed" />,
      count: data?.orders.packed,
      to: '/orders',
      search: { status: 'packed' },
    },
    {
      key: 'refundDue',
      icon: <PaymentStatusIcon status="refund_due" />,
      count: data?.orders.refundDue,
      to: '/orders',
      search: { paymentStatus: 'refund_due' },
    },
  ]
  if (data?.lowStock !== null) {
    tasks.push({
      key: 'lowStock',
      icon: (
        <PackageMinus
          aria-hidden
          className="text-amber-600 dark:text-amber-400"
        />
      ),
      count: data?.lowStock,
      to: '/products',
      search: { lowStock: true },
    })
  }

  return (
    <section aria-label={t('tasks.title')} className="flex flex-col gap-3">
      <h4 className="text-lg font-semibold">{t('tasks.title')}</h4>
      <ul className="bg-card flex flex-col divide-y overflow-hidden rounded-xl border shadow-sm lg:flex-row lg:divide-x lg:divide-y-0">
        {tasks.map(({ key, icon, count, to, search }) => (
          <li key={key} className="flex-1">
            <Link
              to={to}
              search={search as never}
              className="hover:bg-accent focus-visible:ring-ring/50 flex h-full items-center gap-2.5 px-4 py-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-inset [&_svg]:size-4 [&_svg]:shrink-0"
            >
              {icon}
              <span className="flex-1 leading-4">{t(`tasks.${key}`)}</span>
              <span
                className={cn(
                  'min-w-4 text-right text-base font-semibold tabular-nums',
                  count === 0 && 'text-muted-foreground font-normal',
                )}
              >
                {count !== undefined && formatNumber(count)}
              </span>
              <ChevronRight
                aria-hidden
                className="text-muted-foreground lg:hidden"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
