import { useTranslation } from 'react-i18next'
import { ApiError } from '@/lib/api-client'

// The API's error codes that have their own message. Any other code, such
// as 'internal_error', gets the 'unknown' message.
const API_ERROR_KEYS = {
  email_taken: 'apiErrors.email_taken',
  name_taken: 'apiErrors.name_taken',
  has_children: 'apiErrors.has_children',
  has_products: 'apiErrors.has_products',
  has_orders: 'apiErrors.has_orders',
  order_changed: 'apiErrors.order_changed',
  status_not_allowed: 'apiErrors.status_not_allowed',
  return_expired: 'apiErrors.return_expired',
  nothing_due: 'apiErrors.nothing_due',
  order_not_cancelled: 'apiErrors.order_not_cancelled',
  has_payments: 'apiErrors.has_payments',
  export_limit: 'apiErrors.export_limit',
  sku_taken: 'apiErrors.sku_taken',
  code_taken: 'apiErrors.code_taken',
  default_language: 'apiErrors.default_language',
  has_translations: 'apiErrors.has_translations',
  missing_translations: 'apiErrors.missing_translations',
  demo_account: 'apiErrors.demo_account',
  own_account: 'apiErrors.own_account',
  forbidden: 'apiErrors.forbidden',
  unauthorized: 'apiErrors.unauthorized',
  not_found: 'apiErrors.not_found',
  invalid_request: 'apiErrors.invalid_request',
  payload_too_large: 'apiErrors.payload_too_large',
  unsupported_image: 'apiErrors.unsupported_image',
  method_limit: 'apiErrors.method_limit',
  upload_limit: 'apiErrors.upload_limit',
  too_many_requests: 'apiErrors.too_many_requests',
  network: 'apiErrors.network',
} as const

const isKnownCode = (code: string): code is keyof typeof API_ERROR_KEYS =>
  code in API_ERROR_KEYS

// Translates when rendering, so the message follows a change of language.
// An error that does not come from the API keeps its own message.
export function useApiErrorMessage() {
  const { t } = useTranslation()

  return (error: unknown): string => {
    if (error instanceof ApiError) {
      // A code that sends a count has plural messages
      return t(
        isKnownCode(error.code)
          ? API_ERROR_KEYS[error.code]
          : 'apiErrors.unknown',
        { count: error.count ?? 0 },
      )
    }
    return error instanceof Error ? error.message : t('error.unknown')
  }
}
