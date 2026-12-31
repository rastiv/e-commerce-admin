import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { ShoppingBag } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  createDiscount,
  discountQueryOptions,
  editDiscount,
} from '@/api/discounts'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useMoney } from '@/hooks/use-money'
import { rememberOrdersOrigin } from '@/lib/orders-origin'
import { ApiError } from '@/lib/api-client'
import { translationKey } from '@/lib/i18n'
import {
  discountFormSchema,
  toDiscountBody,
  toDiscountFormValues,
} from '@/schemas/discount-form'
import { FormFooter } from '../common/form-footer'
import { Button } from '../ui/button'
import { Form } from '../ui/form'
import { DiscountStatusBadge, useDiscountTexts } from './discount-badges'
import { DiscountForm } from './discount-form'
import type { DiscountFormType } from '@/schemas/discount-form'
import type { Discount } from '@/types/discount'

// Adds a discount, or edits the one it gets
export function DiscountEditor({ discount }: { discount?: Discount }) {
  const { t } = useTranslation('discounts')
  const navigate = useNavigate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()

  const form = useForm<DiscountFormType>({
    resolver: zodResolver(discountFormSchema(discount?.usedCount)),
    defaultValues: toDiscountFormValues(discount),
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (values: DiscountFormType) => {
      const body = toDiscountBody(values, discount)
      return discount ? editDiscount(discount.id, body) : createDiscount(body)
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(discountQueryOptions(saved.id).queryKey, saved)
      queryClient.invalidateQueries({ queryKey: ['discounts'] })
      toast.success(t(discount ? 'toast.updated' : 'toast.created'))
      if (discount) {
        form.reset(toDiscountFormValues(saved))
        // The breadcrumb shows the code
        router.invalidate()
      } else {
        navigate({ to: '/discounts' })
      }
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.code === 'code_taken') {
          form.setError(
            'code',
            { message: translationKey('validation.codeTaken') },
            { shouldFocus: true },
          )
          return
        }
        // Orders may have used the code since the page was loaded
        if (err.fields.includes('maxUses')) {
          form.setError(
            'maxUses',
            { message: translationKey('validation.maxUsesBelow') },
            { shouldFocus: true },
          )
          return
        }
      }
      const message = apiErrorMessage(err)
      toast.error(
        t(discount ? 'toast.updateFailed' : 'toast.createFailed', { message }),
      )
    },
  })

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <h3 className="text-2xl font-semibold">
        {t(discount ? 'edit' : 'create')}
      </h3>
      {discount && <DiscountFigures discount={discount} />}
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((values) => mutate(values))}
          className="mb-6 space-y-6"
        >
          <DiscountForm />
          <FormFooter form={form} isLoading={isPending} />
        </form>
      </Form>
    </div>
  )
}

// How the campaign goes, and the way to its orders
function DiscountFigures({ discount }: { discount: Discount }) {
  const { t } = useTranslation('discounts')
  const { formatMoney } = useMoney()
  const { usesText } = useDiscountTexts()
  const figures = [
    { label: t('columns.usedCount'), value: usesText(discount) },
    { label: t('columns.revenue'), value: formatMoney(discount.revenue) },
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border p-3">
      <DiscountStatusBadge status={discount.status} />
      <dl className="flex gap-6 text-sm">
        {figures.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <Button
        variant="outline"
        size="sm"
        className="ml-auto"
        nativeButton={false}
        render={
          <Link
            to="/orders"
            search={{ discountId: discount.id } as never}
            onClick={() => rememberOrdersOrigin(discount.id)}
          />
        }
      >
        <ShoppingBag />
        {t('actions.orders')}
      </Button>
    </div>
  )
}
