import * as z from 'zod'
import { CURRENCY_CODES } from 'shopdesk-shared/currencies'
import { isIban, normalizeIban } from 'shopdesk-shared/iban'
import { MAX_VAT_RATE } from 'shopdesk-shared/vat'
import { cents, email, optionalText } from '../lib/fields'

// The rules for the shop's settings that the API accepts. The client's form
// checks the same rules first (client/src/schemas/settings-form.ts). Unknown
// keys are dropped.
export const settingsFields = {
  shopName: z.string().trim().min(2).max(100),
  // Empty or missing is stored as NULL
  email: z
    .union([z.literal(''), email])
    .nullish()
    .transform((value) => (value ? value : null)),
  phone: optionalText,
  address: optionalText,
  currency: z.enum(CURRENCY_CODES),
  // In hundredths of a percent
  vatRate: z.number().int().min(0).max(MAX_VAT_RATE),
  vatNumber: optionalText,
  cashOnDeliveryActive: z.boolean(),
  cashOnDeliveryFee: cents,
  bankTransferActive: z.boolean(),
  bankHolder: optionalText,
  iban: z
    .string()
    .transform(normalizeIban)
    .refine((value) => value === '' || isIban(value))
    .nullish()
    .transform((value) => (value ? value : null)),
  cardActive: z.boolean(),
}
