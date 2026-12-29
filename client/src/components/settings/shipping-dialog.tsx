import { useMutation, useQueryClient } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircleIcon } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  createShippingMethod,
  editShippingMethod,
} from '@/api/shipping-methods'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useFormLanguages } from '@/hooks/use-form-languages'
import { useMoney } from '@/hooks/use-money'
import {
  MAX_SHIPPING_DESCRIPTION,
  shippingFormSchema,
  toShippingBody,
  toShippingFormValues,
} from '@/schemas/shipping-form'
import { CMInput } from '../common/cm-input'
import { TranslationTabs, useTranslationTab } from '../common/translation-tabs'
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
import type { ShippingFormType } from '@/schemas/shipping-form'
import type { ShippingMethod } from '@/types/shipping-method'

type ShippingFormProps = {
  // None for a new method
  method?: ShippingMethod
  onDone: () => void
}

function ShippingForm({ method, onDone }: ShippingFormProps) {
  const { t } = useTranslation(['settings', 'common'])
  const { withCurrency } = useMoney()
  const apiErrorMessage = useApiErrorMessage()
  const queryClient = useQueryClient()
  const { languages, defaultLanguage } = useFormLanguages()

  const form = useForm<ShippingFormType>({
    resolver: zodResolver(shippingFormSchema(defaultLanguage)),
    defaultValues: toShippingFormValues(languages, method),
  })
  const { tab, setTab, showErrorTab } = useTranslationTab(form, languages)

  const { mutate, isPending } = useMutation({
    mutationFn: (values: ShippingFormType) =>
      method
        ? editShippingMethod({
            id: method.id,
            ...toShippingBody(values, method.translations),
          })
        : createShippingMethod(toShippingBody(values)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shipping-methods'] })
      // How many translations each language has
      queryClient.invalidateQueries({ queryKey: ['languages'] })
      toast.success(t('toast.updated'))
      onDone()
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
  })

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => mutate(values), showErrorTab)}
        className="flex flex-col gap-6"
      >
        <TranslationTabs
          languages={languages}
          tab={tab}
          onTabChange={setTab}
          descriptionMaxLength={MAX_SHIPPING_DESCRIPTION}
        />
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <CMInput
            inputName="price"
            label={withCurrency(t('shipping.price'))}
            inputMode="decimal"
            autoComplete="off"
          />
          <CMInput
            inputName="freeFrom"
            label={withCurrency(t('shipping.freeFromField'))}
            placeholder={t('shipping.never')}
            inputMode="decimal"
            autoComplete="off"
          />
        </div>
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

type ShippingDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  method?: ShippingMethod
}

// Adding a method, or editing one, over the list. The form is inside the
// popup, so each opening starts from fresh values.
export function ShippingDialog({
  open,
  onOpenChange,
  method,
}: ShippingDialogProps) {
  const { t } = useTranslation('settings')
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {method ? t('shipping.edit') : t('shipping.create')}
          </DialogTitle>
        </DialogHeader>
        <ShippingForm method={method} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
