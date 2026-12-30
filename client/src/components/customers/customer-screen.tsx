import { useParams } from '@tanstack/react-router'
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { customerFormSchema } from '@/schemas/customer-form'
import { Form } from '@/components/ui/form'
import { FormFooter } from '@/components/common/form-footer'
import { customerQueryOptions, editCustomer } from '@/api/customers'
import { parseISODate, toISODate } from '@/lib/utils'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { CustomerForm } from './customer-form'
import type { CustomerFormType } from '@/schemas/customer-form'

export function CustomerScreen() {
  const { t } = useTranslation('customers')
  const { customerId } = useParams({ strict: false })
  const apiErrorMessage = useApiErrorMessage()
  const queryClient = useQueryClient()
  const customerQuery = useSuspenseQuery(
    customerQueryOptions(Number(customerId)),
  )
  const { data: customer } = customerQuery
  const formattedCustomer = {
    ...customer,
    birthDate: customer.birthDate
      ? parseISODate(customer.birthDate)
      : undefined,
  }

  const form = useForm<CustomerFormType>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: formattedCustomer,
  })

  const customerIsActive = form.watch('isActive')

  const { mutate, isPending } = useMutation({
    mutationFn: editCustomer,
    onSuccess: (updatedCustomer) => {
      queryClient.setQueryData(
        customerQueryOptions(Number(customerId)).queryKey,
        updatedCustomer,
      )

      queryClient.invalidateQueries({
        queryKey: ['customers'],
        type: 'all',
      })

      form.reset({
        ...updatedCustomer,
        birthDate: updatedCustomer.birthDate
          ? parseISODate(updatedCustomer.birthDate)
          : undefined,
      })
      toast.success(t('toast.updated'))
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
  })

  const handleSubmit = form.handleSubmit((values: CustomerFormType) => {
    const formattedValues = {
      ...values,
      birthDate: values.birthDate ? toISODate(values.birthDate) : undefined,
      id: Number(customerId),
      registeredAt: customer.registeredAt,
      addresses: customer.addresses,
    }
    return mutate(formattedValues)
  })

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('edit')}</h3>
      <Form {...form}>
        <form onSubmit={handleSubmit} className="space-y-6 mb-6">
          <CustomerForm
            customerIsActive={customerIsActive}
            isGuest={!customer.registeredAt}
          />
          <FormFooter form={form} isLoading={isPending} />
        </form>
      </Form>
    </div>
  )
}
