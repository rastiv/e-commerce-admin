import { useParams } from '@tanstack/react-router'
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { brandFormSchema } from '@/schemas/brand-form'
import { Form } from '@/components/ui/form'
import { FormFooter } from '@/components/common/form-footer'
import { brandQueryOptions, editBrand } from '@/api/brands'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { BrandForm } from './brand-form'
import type { BrandFormType } from '@/schemas/brand-form'

export function BrandScreen() {
  const { t } = useTranslation('brands')
  const { brandId } = useParams({ strict: false })
  const apiErrorMessage = useApiErrorMessage()
  const queryClient = useQueryClient()
  const brandQuery = useSuspenseQuery(brandQueryOptions(Number(brandId)))
  const { data: brand } = brandQuery

  const form = useForm<BrandFormType>({
    resolver: zodResolver(brandFormSchema),
    defaultValues: { ...brand },
  })

  const { mutate, isPending } = useMutation({
    mutationFn: editBrand,
    onSuccess: (updatedBrand) => {
      queryClient.setQueryData(
        brandQueryOptions(Number(brandId)).queryKey,
        updatedBrand,
      )

      queryClient.invalidateQueries({
        queryKey: ['brands'],
        type: 'all',
      })

      form.reset({
        ...updatedBrand,
      })
      toast.success(t('toast.updated'))
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
  })

  const handleSubmit = form.handleSubmit((values: BrandFormType) => {
    const formattedValues = {
      ...values,
      id: Number(brandId),
    }
    return mutate(formattedValues)
  })

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('edit')}</h3>
      <Form {...form}>
        <form onSubmit={handleSubmit} className="space-y-6 mb-6">
          <BrandForm />
          <FormFooter form={form} isLoading={isPending} />
        </form>
      </Form>
    </div>
  )
}
