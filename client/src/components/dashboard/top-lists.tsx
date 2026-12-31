import { Link } from '@tanstack/react-router'
import { Trophy, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { useMoney } from '@/hooks/use-money'
import { PERMISSIONS } from '@/lib/roles'
import { TABLE_LINK } from '@/lib/table-features'
import { cn } from '@/lib/utils'
import { SectionCard } from '../common/section-card'
import { Thumbnail } from '../common/thumbnail'
import type { ReactNode } from 'react'
import type { TopCustomer, TopProduct } from '@/types/dashboard'

const NAME = 'max-w-full truncate'

function Row({
  picture,
  name,
  note,
  amount,
}: {
  picture?: ReactNode
  name: ReactNode
  note: string
  amount: string
}) {
  return (
    <li className="flex items-center gap-3 py-3 text-sm first:pt-0 last:pb-0">
      {picture}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        {name}
        <span className="text-muted-foreground text-xs">{note}</span>
      </div>
      <span className="shrink-0 tabular-nums">{amount}</span>
    </li>
  )
}

function List({ children }: { children: Array<ReactNode> }) {
  const { t } = useTranslation('dashboard')
  return children.length > 0 ? (
    <ol className="divide-y">{children}</ol>
  ) : (
    <p className="text-muted-foreground text-sm">{t('chart.empty')}</p>
  )
}

// By the pieces sold. A name leads to the product for a role that may edit
// it, as in the list of products.
export function TopProducts({ products }: { products: Array<TopProduct> }) {
  const { t } = useTranslation('dashboard')
  const { hasPermission } = useAuth()
  const { formatMoney } = useMoney()
  return (
    <SectionCard title={t('topProducts')} icon={Trophy} aside={t('byPieces')}>
      <List>
        {products.map(({ id, name, imageUrl, quantity, sales }) => (
          <Row
            key={id}
            picture={<Thumbnail url={imageUrl} />}
            name={
              hasPermission(PERMISSIONS.EDIT_PRODUCT) ? (
                <Link
                  to="/products/$productId"
                  params={{ productId: String(id) }}
                  title={name}
                  className={cn(NAME, TABLE_LINK)}
                >
                  {name}
                </Link>
              ) : (
                <span title={name} className={NAME}>
                  {name}
                </span>
              )
            }
            note={t('pieces', { count: quantity })}
            amount={formatMoney(sales)}
          />
        ))}
      </List>
    </SectionCard>
  )
}

export function TopCustomers({ customers }: { customers: Array<TopCustomer> }) {
  const { t } = useTranslation('dashboard')
  const { hasPermission } = useAuth()
  const { formatMoney } = useMoney()
  return (
    <SectionCard title={t('topCustomers')} icon={Users} aside={t('byAmount')}>
      <List>
        {customers.map(({ id, firstName, lastName, orderCount, sales }) => {
          const name = `${firstName} ${lastName}`
          return (
            <Row
              key={id}
              name={
                hasPermission(PERMISSIONS.VIEW_CUSTOMERS) ? (
                  <Link
                    to="/customers/$customerId"
                    params={{ customerId: String(id) }}
                    title={name}
                    className={cn(NAME, TABLE_LINK)}
                  >
                    {name}
                  </Link>
                ) : (
                  <span title={name} className={NAME}>
                    {name}
                  </span>
                )
              }
              note={t('orders', { count: orderCount })}
              amount={formatMoney(sales)}
            />
          )
        })}
      </List>
    </SectionCard>
  )
}
