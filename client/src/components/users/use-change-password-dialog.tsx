import { useState } from 'react'
import { DialogClose, DialogDescription } from '@radix-ui/react-dialog'
import { LoaderCircleIcon } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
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
  const [open, setOpen] = useState<boolean>(false)
  const [userId, setUserId] = useState<number | undefined>()
  const [email, setEmail] = useState<string | undefined>()
  const { currentUser } = useAuth()
  const { mutate, isPending } = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      form.reset()
      toast.success('Password changed successfully')
    },
    onError: (err) => {
      toast.error(`Failed to change password. ${err.message}`)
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
          <DialogTitle>Change Password</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Change password of user{' '}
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
              label="New password"
              type="password"
            />
            <CMInput
              inputName="confirmPassword"
              label="Confirm password"
              type="password"
            />
            {currentUser?.id !== userId && (
              <CMSwitchBox
                inputName="sendEmail"
                label="Send email"
                description={`Send the user's new password via email`}
                className="mb-6"
              />
            )}

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={isPending}>
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isPending}>
                {isPending && <LoaderCircleIcon className="animate-spin" />}{' '}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )

  return { dialog, openDialog, closeDialog }
}
