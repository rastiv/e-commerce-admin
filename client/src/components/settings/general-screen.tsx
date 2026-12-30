import { useSuspenseQuery } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { settingsQueryOptions } from '@/api/settings'
import { useAuth } from '@/context/auth-context'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useLabels } from '@/hooks/use-labels'
import { useSaveSettings } from '@/hooks/use-save-settings'
import { PERMISSIONS } from '@/lib/roles'
import {
  settingsFormSchema,
  toSettingsBody,
  toSettingsFormValues,
} from '@/schemas/settings-form'
import { CMInput } from '../common/cm-input'
import { CMSelect } from '../common/cm-select'
import { FormFooter } from '../common/form-footer'
import { Form } from '../ui/form'
import type { SettingsFormType } from '@/schemas/settings-form'

// Read only for a role that may see the settings but not change them
export function GeneralScreen() {
  const { t } = useTranslation(['settings', 'common'])
  const { hasPermission } = useAuth()
  const { currencyOptions } = useLabels()
  const { dialog, confirm } = useConfirmDialog()
  const { data: settings } = useSuspenseQuery(settingsQueryOptions())
  const disabled = !hasPermission(PERMISSIONS.EDIT_SETTINGS)

  const form = useForm<SettingsFormType>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: toSettingsFormValues(settings),
  })

  const { mutate, isPending } = useSaveSettings((saved) =>
    form.reset(toSettingsFormValues(saved)),
  )

  const handleSubmit = form.handleSubmit(async (values) => {
    if (values.currency !== settings.currency) {
      const confirmed = await confirm({
        title: t('currencyChange.title'),
        description: t('currencyChange.description', {
          from: settings.currency,
          to: values.currency,
        }),
        cancelText: t('common:dialog.cancel'),
        confirmText: t('currencyChange.confirm'),
      })
      if (!confirmed) return
    }
    mutate(toSettingsBody(values))
  })

  return (
    <div className="flex max-w-lg flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('general.title')}</h3>
      <Form {...form}>
        <form
          onSubmit={handleSubmit}
          // Our own messages, in the language of the interface
          noValidate
          className="mb-6 space-y-6"
        >
          <CMInput
            inputName="shopName"
            label={t('general.shopName')}
            disabled={disabled}
          />
          <CMInput
            inputName="email"
            type="email"
            label={t('common:fields.email')}
            disabled={disabled}
          />
          <CMInput
            inputName="phone"
            type="tel"
            label={t('common:fields.phone')}
            disabled={disabled}
          />
          <CMInput
            inputName="address"
            label={t('common:fields.address')}
            disabled={disabled}
          />
          <CMSelect
            inputName="currency"
            label={t('general.currency')}
            data={currencyOptions}
            disabled={disabled}
          />
          <div className="space-y-2">
            <CMInput
              inputName="returnDays"
              label={t('general.returnDays')}
              inputMode="numeric"
              autoComplete="off"
              disabled={disabled}
            />
            <p className="text-muted-foreground text-sm">
              {t('general.returnDaysHint')}
            </p>
          </div>
          {!disabled && (
            <FormFooter form={form} isLoading={isPending} hideBack />
          )}
        </form>
      </Form>
      {dialog}
    </div>
  )
}
