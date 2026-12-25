import { useState } from 'react'
import { DialogClose, DialogDescription } from '@radix-ui/react-dialog'
import { LoaderCircleIcon } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { changePasswordFormSchema } from '@/schemas/customer-form'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { changePassword } from '@/api/customers'
import { CMInput } from '../common/cm-input'
import { Form } from '../ui/form'
import { CMSwitchBox } from '../common/cm-switch-box'
import type { ChangePasswordFormType } from '@/schemas/customer-form'

type OpenDialogProps = {
  customerId: number
  email: string
}

export function useChangeCustomerPasswordDialog() {
  const { t } = useTranslation(['customers', 'common'])
  const [open, setOpen] = useState<boolean>(false)
  const [customerId, setCustomerId] = useState<number | undefined>()
  const [email, setEmail] = useState<string | undefined>()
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
    setCustomerId(props.customerId)
    setEmail(props.email)
    setOpen(true)
  }

  const closeDialog = () => setOpen(false)

  const handleSubmit = (values: ChangePasswordFormType) => {
    if (customerId && email) {
      mutate({
        id: customerId,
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
            <CMSwitchBox
              inputName="sendEmail"
              label={t('common:fields.sendEmail')}
              description={t('changePassword.sendEmailDescription')}
              className="mb-6"
            />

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
