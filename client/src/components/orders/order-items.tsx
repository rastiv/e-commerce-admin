import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { useMoneyIn } from '@/hooks/use-money'
import { PERMISSIONS } from '@/lib/roles'
import { Badge } from '../ui/badge'
import { ColorSwatch } from '../products/product-variants'
import type { OrderDetails, OrderItem } from '@/types/order'

// The color, the size and the SKU of an item, on one line
export function OrderItemOptions({ item }: { item: OrderItem }) {
  const { colorLabel } = useLabels()
  return (
    <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
      {item.color && (
        <span className="flex items-center gap-1.5">
          <ColorSwatch color={item.color} className="size-3" />
          {colorLabel(item.color)}
        </span>
      )}
      {item.size && <span>{item.size}</span>}
      <span>{item.sku}</span>
    </span>
  )
}

export function OrderItems({ order }: { order: OrderDetails }) {
  const { t } = useTranslation('orders')
  const { hasPermission } = useAuth()
  const { formatNumber } = useFormat()
  const formatMoney = useMoneyIn(order.currency)

  return (
    <ul aria-label={t('page.items')} className="divide-y">
      {order.items.map((item) => (
        <li
          key={item.id}
          className="flex items-start justify-between gap-4 py-3 first:pt-0"
        >
          <div className="flex min-w-0 flex-col items-start gap-1">
            {item.productId !== null &&
            hasPermission(PERMISSIONS.EDIT_PRODUCT) ? (
              <Link
                to="/products/$productId"
                params={{ productId: String(item.productId) }}
                className="hover:underline"
              >
                {item.name}
              </Link>
            ) : (
              <span>{item.name}</span>
            )}
            <OrderItemOptions item={item} />
            {item.returnedQuantity > 0 && (
              <Badge variant="outline" className="text-muted-foreground">
                {t('page.returned', { count: item.returnedQuantity })}
              </Badge>
            )}
          </div>
          <div className="shrink-0 text-right">
            {formatMoney(item.price * item.quantity)}
            <p className="text-muted-foreground text-xs">
              {formatNumber(item.quantity)} × {formatMoney(item.price)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
