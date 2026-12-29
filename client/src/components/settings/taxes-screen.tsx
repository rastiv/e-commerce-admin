import { useSuspenseQuery } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { includedVat } from 'shopdesk-shared/vat'
import { settingsQueryOptions } from '@/api/settings'
import { useAuth } from '@/context/auth-context'
import { useMoney } from '@/hooks/use-money'
import { useSaveSettings } from '@/hooks/use-save-settings'
import { PERMISSIONS } from '@/lib/roles'
import {
  parseVatRate,
  taxesFormSchema,
  toTaxesBody,
  toTaxesFormValues,
} from '@/schemas/settings-form'
import { CMInput } from '../common/cm-input'
import { FormFooter } from '../common/form-footer'
import { Form } from '../ui/form'
import type { TaxesFormType } from '@/schemas/settings-form'

// The price of the example, 100.00
const EXAMPLE = 10_000

// One VAT rate for the whole shop, which the prices include
export function TaxesScreen() {
  const { t } = useTranslation('settings')
  const { hasPermission } = useAuth()
  const { formatMoney } = useMoney()
  const { data: settings } = useSuspenseQuery(settingsQueryOptions())
  const disabled = !hasPermission(PERMISSIONS.EDIT_SETTINGS)

  const form = useForm<TaxesFormType>({
    resolver: zodResolver(taxesFormSchema),
    defaultValues: toTaxesFormValues(settings),
  })
  const rate = parseVatRate(
    useWatch({ control: form.control, name: 'vatRate' }),
  )
  const { mutate, isPending } = useSaveSettings((saved) =>
    form.reset(toTaxesFormValues(saved)),
  )

  return (
    <div className="flex max-w-lg flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('taxes.title')}</h3>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((values) => mutate(toTaxesBody(values)))}
          className="mb-6 space-y-6"
        >
          <div className="space-y-2">
            <CMInput
              inputName="vatRate"
              label={t('taxes.vatRate')}
              inputMode="decimal"
              autoComplete="off"
              disabled={disabled}
            />
            {rate !== null && (
              <p className="text-muted-foreground text-sm">
                {t('taxes.example', {
                  total: formatMoney(EXAMPLE),
                  vat: formatMoney(includedVat(EXAMPLE, rate)),
                })}
              </p>
            )}
          </div>
          <CMInput
            inputName="vatNumber"
            label={t('taxes.vatNumber')}
            autoComplete="off"
            disabled={disabled}
          />
          {!disabled && (
            <FormFooter form={form} isLoading={isPending} hideBack />
          )}
        </form>
      </Form>
    </div>
  )
}
