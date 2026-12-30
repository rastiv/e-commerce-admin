import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircleIcon } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { addressFormSchema } from '@/schemas/customer-form'
import { CMCombobox } from '../common/cm-combobox'
import { CMInput } from '../common/cm-input'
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
import type { AddressFormType } from '@/schemas/customer-form'
import type { Customer, CustomerAddress } from '@/types/customers'

type AddressFormProps = {
  customer: Customer
  // None for a new one
  address?: CustomerAddress
  isPending: boolean
  onSave: (address: CustomerAddress) => void
}

function AddressForm({
  customer,
  address,
  isPending,
  onSave,
}: AddressFormProps) {
  const { t } = useTranslation(['customers', 'common'])
  const { countryOptions } = useLabels()
  // A new one is most often for the customer
  const recipient = address ?? customer

  const form = useForm<AddressFormType>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: {
      firstName: recipient.firstName,
      lastName: recipient.lastName,
      phone: recipient.phone ?? '',
      country: address?.country ?? '',
      city: address?.city ?? '',
      postalCode: address?.postalCode ?? '',
      address: address?.address ?? '',
    },
  })

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) =>
          onSave({
            // The id and whether it is the default one
            isDefault: false,
            ...address,
            ...values,
            phone: values.phone || null,
            postalCode: values.postalCode || null,
            address: values.address || null,
          }),
        )}
        className="flex flex-col gap-5"
      >
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <CMInput inputName="firstName" label={t('common:fields.firstName')} />
          <CMInput inputName="lastName" label={t('common:fields.lastName')} />
        </div>
        <CMInput inputName="phone" label={t('common:fields.phone')} />
        <CMCombobox
          inputName="country"
          label={t('fields.country')}
          placeholder={t('fields.selectCountry')}
          data={countryOptions}
        />
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <CMInput inputName="city" label={t('fields.city')} />
          <CMInput inputName="postalCode" label={t('fields.postalCode')} />
        </div>
        <CMInput inputName="address" label={t('common:fields.address')} />
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            {t('common:dialog.cancel')}
          </DialogClose>
          <Button type="submit" disabled={isPending || !form.formState.isDirty}>
            {isPending && <LoaderCircleIcon className="animate-spin" />}
            {t('common:form.save')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  )
}

type AddressDialogProps = AddressFormProps & {
  open: boolean
  onClose: () => void
}

export function AddressDialog({ open, onClose, ...props }: AddressDialogProps) {
  const { t } = useTranslation('customers')
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {props.address ? t('addresses.edit') : t('addresses.add')}
          </DialogTitle>
        </DialogHeader>
        <AddressForm {...props} />
      </DialogContent>
    </Dialog>
  )
}
