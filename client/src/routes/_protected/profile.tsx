import { createFileRoute } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { editProfile } from '@/api/users'
import { profileFormSchema } from '@/schemas/user-form'
import { Form } from '@/components/ui/form'
import { FormFooter } from '@/components/common/form-footer'
import { ProfileForm } from '@/components/users/profile-form'
import { translationKey } from '@/lib/i18n'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import type { ProfileFormType } from '@/schemas/user-form'

export const Route = createFileRoute('/_protected/profile')({
  loader: () => {
    return {
      crumbs: [
        { pathname: '/profile', labelKey: translationKey('nav.profile') },
      ],
    }
  },
  component: ProfilePage,
})

function ProfilePage() {
  const { t } = useTranslation(['users', 'common'])
  const { currentUser, updateCurrentUser } = useAuth()
  const apiErrorMessage = useApiErrorMessage()

  const form = useForm<ProfileFormType>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: currentUser ?? {},
  })

  const { mutate, isPending } = useMutation({
    mutationFn: editProfile,
    onSuccess: (updatedUser) => {
      updateCurrentUser(updatedUser)

      form.reset(updatedUser)
      toast.success(t('toast.profileUpdated'))
    },
    onError: (err) => {
      toast.error(
        t('toast.profileUpdateFailed', { message: apiErrorMessage(err) }),
      )
    },
  })

  const handleSubmit = form.handleSubmit((values: ProfileFormType) => {
    mutate(values)
  })

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('common:nav.profile')}</h3>
      <Form {...form}>
        <form onSubmit={handleSubmit} className="space-y-6 mb-6">
          <ProfileForm isDemoAccount={currentUser?.isDefault} />
          <FormFooter form={form} isLoading={isPending} />
        </form>
      </Form>
    </div>
  )
}
