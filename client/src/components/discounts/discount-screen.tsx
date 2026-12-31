import { useSuspenseQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { discountQueryOptions } from '@/api/discounts'
import { DiscountEditor } from './discount-editor'

export function DiscountScreen() {
  const { discountId } = useParams({ strict: false })
  const { data: discount } = useSuspenseQuery(
    discountQueryOptions(Number(discountId)),
  )
  // The form starts anew for another discount
  return <DiscountEditor key={discount.id} discount={discount} />
}
