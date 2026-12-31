import * as z from 'zod'
import { translationKey } from '@/lib/i18n'

// Rules for fields that several forms share, the same as the API's in
// server/src/lib/fields.ts

export const email = z
  .email(translationKey('validation.email'))
  .max(254, translationKey('validation.tooLong'))

// A first or a last name, and a city, which has the same limits
export const personName = z
  .string()
  .trim()
  .min(2, translationKey('validation.nameTooShort'))
  .max(100, translationKey('validation.tooLong'))

// A text that may be empty, such as a phone or an address
export const optionalText = z
  .string()
  .trim()
  .max(200, translationKey('validation.tooLong'))
