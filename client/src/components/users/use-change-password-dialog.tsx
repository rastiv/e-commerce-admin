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
import { changePassword } from '@/api/users'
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
  const { mutate, isPending } = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      form.reset()
      toast.success(t('toast.passwordChanged'))
    },
    onError: (err) => {
      toast.error(t('toast.passwordChangeFailed', { message: err.message }))
    },
  })

  const form = useForm<ChangePasswordFormType>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
      sendEmail: true,
    },
  })

  const openDialog = (props: OpenDialogProps): void => {
    setUserId(props.userId)
    setEmail(props.email)
    setOpen(true)
  }

  const closeDialog = () => setOpen(false)

  const handleSubmit = (values: ChangePasswordFormType) => {
    if (userId && email) {
      mutate({
        id: userId,
        email: email,
        password: values.password,
      })
    }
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
            {currentUser?.id !== userId && (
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
