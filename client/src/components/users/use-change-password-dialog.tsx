import { useState } from 'react'
import { DialogClose, DialogDescription } from '@radix-ui/react-dialog'
import { LoaderCircleIcon } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/auth-context'
import { changeOwnPassword, changeUserPassword } from '@/api/users'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { changePasswordFormSchema } from '@/schemas/user-form'
import { CMSwitchBox } from '../common/cm-switch-box'
import { Form } from '../ui/form'
import { CMInput } from '../common/cm-input'
import type { ChangePasswordFormType } from '@/schemas/user-form'

type OpenDialogProps = {
  userId: number
  email: string
}

export function useChangePasswordDialog() {
  const { t } = useTranslation(['users', 'common'])
  const [open, setOpen] = useState<boolean>(false)
  const [userId, setUserId] = useState<number | undefined>()
  const [email, setEmail] = useState<string | undefined>()
  const { currentUser } = useAuth()
  const apiErrorMessage = useApiErrorMessage()
  const { mutate, isPending } = useMutation({
    mutationFn: async (values: ChangePasswordFormType) => {
      if (values.isOwnPassword) {
        await changeOwnPassword({
          currentPassword: values.currentPassword,
          password: values.password,
        })
      } else if (userId) {
        await changeUserPassword({ id: userId, password: values.password })
      }
    },
    onSuccess: () => {
      form.reset()
      setOpen(false)
      toast.success(t('toast.passwordChanged'))
    },
    onError: (err) => {
      toast.error(
        t('toast.passwordChangeFailed', { message: apiErrorMessage(err) }),
      )
    },
  })

  const form = useForm<ChangePasswordFormType>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
      sendEmail: true,
      isOwnPassword: false,
      currentPassword: '',
    },
  })

  const openDialog = (props: OpenDialogProps): void => {
    setUserId(props.userId)
    setEmail(props.email)
    form.reset({
      ...form.formState.defaultValues,
      isOwnPassword: props.userId === currentUser?.id,
    })
    setOpen(true)
  }

  const isOwnPassword = form.watch('isOwnPassword')

  const closeDialog = () => setOpen(false)

  const handleSubmit = (values: ChangePasswordFormType) => {
    mutate(values)
  }

  const handleCancel = () => {
    setOpen(false)
  }

  const dialog = (
    <Dialog open={open} onOpenChange={handleCancel}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader className="mb-4">
          <DialogTitle>{t('changePassword.title')}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {t('changePassword.description')}{' '}
            <span className="font-semibold">{email}</span>
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-6"
          >
            {isOwnPassword && (
              <CMInput
                inputName="currentPassword"
                label={t('common:fields.currentPassword')}
                type="password"
              />
            )}
            <CMInput
              inputName="password"
              label={t('common:fields.newPassword')}
              type="password"
            />
            <CMInput
              inputName="confirmPassword"
              label={t('common:fields.confirmPassword')}
              type="password"
            />
            {!isOwnPassword && (
              <CMSwitchBox
                inputName="sendEmail"
                label={t('common:fields.sendEmail')}
                description={t('changePassword.sendEmailDescription')}
                className="mb-6"
              />
            )}

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={isPending}>
                  {t('common:dialog.cancel')}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isPending}>
                {isPending && <LoaderCircleIcon className="animate-spin" />}{' '}
                {t('common:dialog.saveChanges')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )

  return { dialog, openDialog, closeDialog }
}
