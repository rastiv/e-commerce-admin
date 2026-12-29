import { useSuspenseQuery } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { settingsQueryOptions } from '@/api/settings'
import { useAuth } from '@/context/auth-context'
import { useMoney } from '@/hooks/use-money'
import { useSaveSettings } from '@/hooks/use-save-settings'
import { PERMISSIONS } from '@/lib/roles'
import {
  paymentsFormSchema,
  toPaymentsBody,
  toPaymentsFormValues,
} from '@/schemas/settings-form'
import { CMInput } from '../common/cm-input'
import { CMSwitchBox } from '../common/cm-switch-box'
import { FormFooter } from '../common/form-footer'
import { Form } from '../ui/form'
import type { PaymentsFormType } from '@/schemas/settings-form'

// The payment methods, a fixed list: each is turned on or off, and shows its
// details while it is on
export function PaymentsScreen() {
  const { t } = useTranslation('settings')
  const { hasPermission } = useAuth()
  const { withCurrency } = useMoney()
  const { data: settings } = useSuspenseQuery(settingsQueryOptions())
  const disabled = !hasPermission(PERMISSIONS.EDIT_SETTINGS)

  const form = useForm<PaymentsFormType>({
    resolver: zodResolver(paymentsFormSchema),
    defaultValues: toPaymentsFormValues(settings),
  })
  const [cashOnDelivery, bankTransfer, card] = useWatch({
    control: form.control,
    name: ['cashOnDeliveryActive', 'bankTransferActive', 'cardActive'],
  })
  const { mutate, isPending } = useSaveSettings((saved) =>
    form.reset(toPaymentsFormValues(saved)),
  )

  return (
    <div className="flex max-w-lg flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('payments.title')}</h3>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((values) =>
            mutate(toPaymentsBody(values)),
          )}
          className="mb-6 space-y-6"
        >
          <CMSwitchBox
            inputName="cashOnDeliveryActive"
            label={t('payments.cashOnDelivery')}
            disabled={disabled}
          />
          {cashOnDelivery && (
            <div className="border-l-2 pl-4">
              <CMInput
                inputName="cashOnDeliveryFee"
                label={withCurrency(t('payments.fee'))}
                inputMode="decimal"
                autoComplete="off"
                disabled={disabled}
              />
            </div>
          )}
          <CMSwitchBox
            inputName="bankTransferActive"
            label={t('payments.bankTransfer')}
            disabled={disabled}
          />
          {bankTransfer && (
            <div className="space-y-6 border-l-2 pl-4">
              <CMInput
                inputName="bankHolder"
                label={t('payments.bankHolder')}
                autoComplete="off"
                disabled={disabled}
              />
              <CMInput
                inputName="iban"
                label={t('payments.iban')}
                autoComplete="off"
                disabled={disabled}
              />
            </div>
          )}
          <CMSwitchBox
            inputName="cardActive"
            label={t('payments.card')}
            description={t('payments.cardHint')}
            disabled={disabled}
          />
          {!cashOnDelivery && !bankTransfer && !card && (
            <p role="status" className="text-sm text-amber-600">
              {t('payments.noneActive')}
            </p>
          )}
          {!disabled && (
            <FormFooter form={form} isLoading={isPending} hideBack />
          )}
        </form>
      </Form>
    </div>
  )
}
