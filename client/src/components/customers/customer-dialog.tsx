import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircleIcon } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { parseISODate, toISODate } from '@/lib/utils'
import { customerDetailsSchema } from '@/schemas/customer-form'
import { Button } from '../ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { Form } from '../ui/form'
import { CustomerForm } from './customer-form'
import type { CustomerDetailsFormType } from '@/schemas/customer-form'
import type { Customer, CustomerDetails } from '@/types/customers'

type DetailsFormProps = {
  customer: Customer
  isPending: boolean
  onSave: (values: CustomerDetails) => void
}

function DetailsForm({ customer, isPending, onSave }: DetailsFormProps) {
  const { t } = useTranslation()
  const { email, firstName, lastName, phone, gender, isActive } = customer
  const form = useForm<CustomerDetailsFormType>({
    resolver: zodResolver(customerDetailsSchema),
    defaultValues: {
      email,
      firstName,
      lastName,
      phone,
      gender,
      birthDate: customer.birthDate
        ? parseISODate(customer.birthDate)
        : undefined,
      isActive,
    },
  })

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) =>
          onSave({
            ...values,
            birthDate: values.birthDate
              ? toISODate(values.birthDate)
              : undefined,
          }),
        )}
        className="flex flex-col gap-5"
      >
        <CustomerForm customerIsActive={form.watch('isActive')} />
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            {t('dialog.cancel')}
          </DialogClose>
          <Button type="submit" disabled={isPending || !form.formState.isDirty}>
            {isPending && <LoaderCircleIcon className="animate-spin" />}
            {t('form.save')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  )
}

type CustomerDialogProps = DetailsFormProps & {
  open: boolean
  onClose: () => void
}

// The customer's own details. The form is inside the popup, so each opening
// starts from the saved values.
export function CustomerDialog({
  open,
  onClose,
  ...props
}: CustomerDialogProps) {
  const { t } = useTranslation('customers')
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('edit')}</DialogTitle>
        </DialogHeader>
        <DetailsForm {...props} />
      </DialogContent>
    </Dialog>
  )
}
