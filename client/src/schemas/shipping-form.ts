import * as z from 'zod'
import { translationKey } from '@/lib/i18n'
import { parsePrice, toPriceText } from '@/lib/price'
import {
  checkTranslations,
  toTranslationValues,
  toTranslationsBody,
  translationsSchema,
} from './translations'
import type { CatalogLanguage } from '@/types/language'
import type {
  ShippingMethod,
  ShippingMethodBody,
} from '@/types/shipping-method'

// The same rules as the API's, in server/src/shipping/fields.ts, checked
// first here to show the messages next to the fields
export const MAX_SHIPPING_DESCRIPTION = 200

export const shippingFormSchema = (defaultLanguage: string) =>
  z
    .object({
      translations: translationsSchema({
        name: 100,
        description: MAX_SHIPPING_DESCRIPTION,
      }),
      price: z
        .string()
        .refine(
          (text) => parsePrice(text) !== null,
          translationKey('validation.price'),
        ),
      // Empty for a method that is never free
      freeFrom: z
        .string()
        .refine(
          (text) => text.trim() === '' || Boolean(parsePrice(text)),
          translationKey('validation.price'),
        ),
    })
    .superRefine(({ translations }, ctx) =>
      checkTranslations(translations, defaultLanguage, ctx),
    )

export type ShippingFormType = z.infer<ReturnType<typeof shippingFormSchema>>

export const toShippingFormValues = (
  languages: Array<CatalogLanguage>,
  method?: ShippingMethod,
): ShippingFormType => ({
  translations: toTranslationValues(languages, method?.translations),
  price: method ? toPriceText(method.price) : '',
  freeFrom: method?.freeFrom ? toPriceText(method.freeFrom) : '',
})

// What the API takes, given the translations the method had
export const toShippingBody = (
  values: ShippingFormType,
  existing: Record<string, unknown> = {},
): ShippingMethodBody => ({
  price: parsePrice(values.price) as number,
  freeFrom: parsePrice(values.freeFrom),
  translations: toTranslationsBody(values.translations, existing),
})
