import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { PERMISSIONS } from '@/lib/roles'
import { brandFormSchema } from '@/schemas/brand-form'
import { createBrand } from '@/api/brands'
import { Form } from '@/components/ui/form'
import { FormFooter } from '@/components/common/form-footer'
import { BrandForm } from '@/components/brands/brand-form'
import { translationKey } from '@/lib/i18n'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import type { BrandFormType } from '@/schemas/brand-form'

export const Route = createFileRoute('/_protected/brands/create')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.ADD_BRAND)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => {
    const tableState = JSON.parse(
      window.localStorage.getItem('tableState') ?? '{}',
    )
    return {
      crumbs: [
        {
          pathname: '/brands',
          labelKey: translationKey('nav.brands'),
          ...(tableState?.pathname === '/brands' && tableState.search
            ? { search: tableState.search }
            : {}),
        },
        {
          pathname: '/brands/create',
          labelKey: translationKey('crumbs.createBrand'),
        },
      ],
    }
  },
  component: BrandCreatePage,
})

function BrandCreatePage() {
  const { t } = useTranslation('brands')
  const navigate = useNavigate()
  const apiErrorMessage = useApiErrorMessage()

  const initialValues = {
    name: '',
    url: '',
    description: '',
  }

  const form = useForm<BrandFormType>({
    resolver: zodResolver(brandFormSchema),
    defaultValues: initialValues,
  })

  const { mutate, isPending } = useMutation({
    mutationFn: createBrand,
    onSuccess: (data) => {
      form.reset()
      toast.success(t('toast.created'))
      navigate({
        to: '/brands/$brandId',
        params: { brandId: String(data.id) },
      })
    },
    onError: (err) => {
      toast.error(t('toast.createFailed', { message: apiErrorMessage(err) }))
    },
  })

  const handleSubmit = form.handleSubmit((values: BrandFormType) => {
    mutate(values)
  })

  return (
    <div className="max-w-md mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('create')}</h3>
      <Form {...form}>
        <form onSubmit={handleSubmit} className="space-y-6 mb-6">
          <BrandForm />
          <FormFooter form={form} isLoading={isPending} />
        </form>
      </Form>
    </div>
  )
}
