import { useEffect, useRef } from 'react'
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
import { permissionsFor } from '@/lib/roles'
import { editUser, userQueryOptions } from '@/api/users'
import { UserForm } from '@/components/users/user-form'
import { userEditFormSchema } from '@/schemas/user-form'
import { Form } from '@/components/ui/form'
import { FormFooter } from '@/components/common/form-footer'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import type { UserEditFormType } from '@/schemas/user-form'

export function UserScreen() {
  const { t } = useTranslation('users')
  const { userId } = useParams({ strict: false })
  const { currentUser, updateCurrentUser } = useAuth()
  const apiErrorMessage = useApiErrorMessage()
  const queryClient = useQueryClient()
  const userQuery = useSuspenseQuery(userQueryOptions(Number(userId)))
  const { data: user } = userQuery

  const form = useForm<UserEditFormType>({
    resolver: zodResolver(userEditFormSchema),
    defaultValues: user,
  })

  const userIsActive = form.watch('isActive')
  const userRole = form.watch('role')

  const { mutate, isPending } = useMutation({
    mutationFn: editUser,
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(
        userQueryOptions(Number(userId)).queryKey,
        updatedUser,
      )
      if (currentUser?.id === updatedUser.id) {
        updateCurrentUser(updatedUser)
      }

      queryClient.invalidateQueries({
        queryKey: ['users'],
        type: 'all',
      })

      form.reset(updatedUser)
      toast.success(t('toast.updated'))
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
  })

  const handleSubmit = form.handleSubmit((values: UserEditFormType) => {
    mutate({ ...values, id: Number(userId) })
  })

  const didMount = useRef(false)
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true
      return
    }
    const permissions = [...permissionsFor(userRole)]
    form.setValue('permissions', permissions)
  }, [userRole])

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('edit')}</h3>
      <Form {...form}>
        <form onSubmit={handleSubmit} className="space-y-6 mb-6">
          <UserForm
            isEditMode={true}
            userIsActive={userIsActive}
            isDemoAccount={user.isDefault}
            isOwnAccount={user.id === currentUser?.id}
          />
          <FormFooter form={form} isLoading={isPending} />
        </form>
      </Form>
    </div>
  )
}
