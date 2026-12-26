import { useEffect } from 'react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { PERMISSIONS, permissionsFor } from '@/lib/roles'
import { UserForm } from '@/components/users/user-form'
import { createUser } from '@/api/users'
import { userCreateFormSchema } from '@/schemas/user-form'
import { removeKeys } from '@/lib/utils'
import { Form } from '@/components/ui/form'
import { FormFooter } from '@/components/common/form-footer'
import { translationKey } from '@/lib/i18n'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import type { UserCreateFormType } from '@/schemas/user-form'

export const Route = createFileRoute('/_protected/users/create')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.ADD_USER)) {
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
          pathname: '/users',
          labelKey: translationKey('nav.users'),
          ...(tableState?.pathname === '/users' && tableState.search
            ? { search: tableState.search }
            : {}),
        },
        {
          pathname: '/users/create',
          labelKey: translationKey('crumbs.createUser'),
        },
      ],
    }
  },
  component: UserCreatePage,
})

const initialValues = {
  email: '',
  firstName: '',
  lastName: '',
  address: '',
  phone: '',
  role: '',
  permissions: [],
  avatar: '',
  isActive: true,
  password: '',
  confirmPassword: '',
}

function UserCreatePage() {
  const { t } = useTranslation('users')
  const navigate = useNavigate()
  const apiErrorMessage = useApiErrorMessage()

  const form = useForm<UserCreateFormType>({
    resolver: zodResolver(userCreateFormSchema),
    defaultValues: initialValues,
  })

  const userIsActive = form.watch('isActive')
  const userRole = form.watch('role')

  const { mutate, isPending } = useMutation({
    mutationFn: createUser,
    onSuccess: (data) => {
      form.reset()
      toast.success(t('toast.created'))
      navigate({ to: '/users/$userId', params: { userId: String(data.id) } })
    },
    onError: (err) => {
      toast.error(t('toast.createFailed', { message: apiErrorMessage(err) }))
    },
  })

  const handleSubmit = form.handleSubmit((values: UserCreateFormType) => {
    const userData = removeKeys(values, ['confirmPassword'])
    mutate(userData)
  })

  useEffect(() => {
    const permissions = [...permissionsFor(userRole)]
    form.setValue('permissions', permissions)
  }, [userRole])

  return (
    <div className="max-w-md mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('create')}</h3>
      <Form {...form}>
        <form onSubmit={handleSubmit} className="space-y-6 mb-6">
          <UserForm userIsActive={userIsActive} />
          <FormFooter form={form} isLoading={isPending} />
        </form>
      </Form>
    </div>
  )
}
