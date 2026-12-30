import * as z from 'zod'
import { CURRENCY_CODES } from 'shopdesk-shared/currencies'
import { formatIban, isIban, normalizeIban } from 'shopdesk-shared/iban'
import { MAX_RETURN_DAYS } from 'shopdesk-shared/orders'
import { MAX_VAT_RATE } from 'shopdesk-shared/vat'
import { translationKey } from '@/lib/i18n'
import { parsePrice, toPriceText } from '@/lib/price'
import type { ShopSettings } from '@/types/settings'

const optionalText = z
  .string()
  .trim()
  .max(200, translationKey('validation.tooLong'))

// The same rules as the API's, in server/src/settings/fields.ts, checked
// first here to show the messages next to the fields
export const settingsFormSchema = z.object({
  shopName: z
    .string()
    .trim()
    .min(2, translationKey('validation.nameTooShort'))
    .max(100, translationKey('validation.tooLong')),
  // Empty, or an email address
  email: z
    .string()
    .trim()
    .max(254, translationKey('validation.tooLong'))
    .refine((value) => value === '' || z.email().safeParse(value).success, {
      error: translationKey('validation.email'),
    }),
  phone: optionalText,
  address: optionalText,
  currency: z.enum(CURRENCY_CODES),
  returnDays: z
    .string()
    .trim()
    .refine(
      (text) =>
        /^\d{1,3}$/.test(text) &&
        Number(text) >= 1 &&
        Number(text) <= MAX_RETURN_DAYS,
      translationKey('validation.returnDays'),
    ),
})
export type SettingsFormType = z.infer<typeof settingsFormSchema>

export const toSettingsFormValues = ({
  shopName,
  email,
  phone,
  address,
  currency,
  returnDays,
}: ShopSettings): SettingsFormType => ({
  shopName,
  email,
  phone,
  address,
  currency,
  returnDays: String(returnDays),
})

export const toSettingsBody = (values: SettingsFormType) => ({
  ...values,
  returnDays: Number(values.returnDays),
})

// A VAT rate as typed, such as 20 or 9,5, in hundredths of a percent, which
// is how parsePrice reads two decimals. null for a text that is not one.
export const parseVatRate = (text: string): number | null => {
  const rate = parsePrice(text)
  return rate !== null && rate <= MAX_VAT_RATE ? rate : null
}

export const taxesFormSchema = z.object({
  vatRate: z
    .string()
    .refine(
      (text) => parseVatRate(text) !== null,
      translationKey('validation.vatRate'),
    ),
  vatNumber: optionalText,
})
export type TaxesFormType = z.infer<typeof taxesFormSchema>

export const toTaxesFormValues = ({
  vatRate,
  vatNumber,
}: ShopSettings): TaxesFormType => ({
  // 20 and 9.5, not 20.00 and 9.50
  vatRate: String(vatRate / 100),
  vatNumber,
})

export const toTaxesBody = (values: TaxesFormType) => ({
  vatRate: parseVatRate(values.vatRate) as number,
  vatNumber: values.vatNumber,
})

// The details of a method are checked only while it is on, as its fields
// show only then
export const paymentsFormSchema = z
  .object({
    cashOnDeliveryActive: z.boolean(),
    cashOnDeliveryFee: z.string(),
    bankTransferActive: z.boolean(),
    bankHolder: optionalText,
    iban: z.string(),
    cardActive: z.boolean(),
  })
  .superRefine((values, ctx) => {
    const refuse = (field: keyof typeof values, message: string) =>
      ctx.addIssue({ code: 'custom', path: [field], message })
    if (
      values.cashOnDeliveryActive &&
      parsePrice(values.cashOnDeliveryFee) === null
    ) {
      refuse('cashOnDeliveryFee', translationKey('validation.price'))
    }
    if (values.bankTransferActive) {
      if (!values.bankHolder) {
        refuse('bankHolder', translationKey('validation.required'))
      }
      if (!isIban(normalizeIban(values.iban))) {
        refuse('iban', translationKey('validation.iban'))
      }
    }
  })
export type PaymentsFormType = z.infer<typeof paymentsFormSchema>

export const toPaymentsFormValues = (
  settings: ShopSettings,
): PaymentsFormType => ({
  cashOnDeliveryActive: settings.cashOnDeliveryActive,
  cashOnDeliveryFee: toPriceText(settings.cashOnDeliveryFee),
  bankTransferActive: settings.bankTransferActive,
  bankHolder: settings.bankHolder,
  iban: formatIban(settings.iban),
  cardActive: settings.cardActive,
})

// A method that is off keeps the details it had
export const toPaymentsBody = (values: PaymentsFormType) => ({
  cashOnDeliveryActive: values.cashOnDeliveryActive,
  bankTransferActive: values.bankTransferActive,
  cardActive: values.cardActive,
  ...(values.cashOnDeliveryActive && {
    cashOnDeliveryFee: parsePrice(values.cashOnDeliveryFee) as number,
  }),
  ...(values.bankTransferActive && {
    bankHolder: values.bankHolder,
    iban: normalizeIban(values.iban),
  }),
})
