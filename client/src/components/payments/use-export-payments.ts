import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { getAllPayments } from '@/api/payments'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useLanguage } from '@/hooks/use-language'
import { downloadCsv, toCsv, toCsvTime } from '@/lib/csv'
import { isISODate } from '@/lib/utils'
import { signed } from './use-payments-table-columns'
import type { PaymentsPageSearchType } from '@/types/search'

// A file of all the payments that match the filters, in the active language
export function useExportPayments(search: PaymentsPageSearchType) {
  const { t } = useTranslation(['payments', 'orders'])
  const language = useLanguage()
  const apiErrorMessage = useApiErrorMessage()

  return useMutation({
    mutationFn: () => getAllPayments(search),
    onSuccess: (payments) => {
      const header = [
        t('columns.createdAt'),
        t('columns.order'),
        t('columns.customer'),
        t('columns.type'),
        t('columns.paymentMethod'),
        t('columns.amount'),
        t('columns.currency'),
        t('columns.vatRate'),
        t('columns.vat'),
        t('columns.userName'),
      ]
      const rows = payments.map((payment) => [
        toCsvTime(payment.createdAt),
        payment.orderId,
        `${payment.firstName} ${payment.lastName}`,
        t(`types.${payment.type}`),
        t(`orders:paymentMethods.${payment.paymentMethod}`),
        signed(payment, payment.amount) / 100,
        payment.currency,
        payment.vatRate / 100,
        signed(payment, payment.vat) / 100,
        payment.userName ?? t('orders:events.byCustomer'),
      ])
      // Named after its period, such as payments_2026-11-01_2026-11-30.csv
      const name = ['payments', search.from, search.to].filter(
        (part, index) => index === 0 || isISODate(part),
      )
      downloadCsv(`${name.join('_')}.csv`, toCsv([header, ...rows], language))
    },
    onError: (error) => {
      toast.error(t('toast.exportFailed', { message: apiErrorMessage(error) }))
    },
  })
}
