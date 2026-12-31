import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { ChartSpline } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { salesQueryOptions } from '@/api/dashboard'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useFormat } from '@/hooks/use-format'
import { useListLanguage } from '@/hooks/use-list-language'
import { SALES_PERIODS, dayBefore, toSalesPeriod } from '@/lib/sales-period'
import { cn } from '@/lib/utils'
import { SectionCard } from '../common/section-card'
import { Spinner } from '../common/spinner'
import { toggleChipClassName } from '../common/toggle-chip'
import { Button } from '../ui/button'
import { PeriodPicker } from './period-picker'
import { SalesChart } from './sales-chart'
import { Tasks } from './tasks'
import { TopCustomers, TopProducts } from './top-lists'

export function DashboardScreen() {
  const { t } = useTranslation('dashboard')
  const { currentUser, isWelcome } = useAuth()
  const { formatDate } = useFormat()
  const apiErrorMessage = useApiErrorMessage()
  const navigate = useNavigate()
  const search: { period?: string; from?: string; to?: string } = useSearch({
    strict: false,
  })
  const period = toSalesPeriod(search)
  const isPreset = typeof period === 'string'
  const { data, error, isPlaceholderData, isFetching, refetch } = useQuery(
    salesQueryOptions(period, useListLanguage()),
  )

  // Both ends are days in the period
  const first = data?.range.bounds[0]
  const last = data && dayBefore(data.range.bounds.at(-1)!)

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      {isWelcome && (
        <h3 className="text-2xl">
          {t('welcome')}{' '}
          <span className="font-semibold">
            {currentUser?.firstName} {currentUser?.lastName}
          </span>
        </h3>
      )}

      <Tasks />

      <section aria-label={t('sales')} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h4 className="text-lg font-semibold">{t('sales')}</h4>
            <span className="text-muted-foreground min-h-5 text-sm">
              {first &&
                last &&
                (first < last
                  ? t('range', {
                      from: formatDate(first),
                      to: formatDate(last),
                    })
                  : formatDate(first))}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <ToggleGroup
              aria-label={t('period')}
              value={isPreset ? [period] : []}
              // Pressing the chosen one again changes nothing
              onValueChange={(values) => {
                const next = values.at(0)
                if (next) {
                  navigate({ to: '.', search: { period: next } as never })
                }
              }}
              className="isolate flex"
            >
              {SALES_PERIODS.map((id) => (
                <Toggle
                  key={id}
                  value={id}
                  className={cn(
                    toggleChipClassName,
                    'relative -ml-px rounded-none first:ml-0 first:rounded-l-md last:rounded-r-md focus-visible:z-20 data-pressed:z-10',
                  )}
                >
                  {t(`periods.${id}`)}
                </Toggle>
              ))}
            </ToggleGroup>
            <PeriodPicker
              value={isPreset ? null : period}
              onChange={(custom) =>
                navigate({ to: '.', search: custom as never })
              }
            />
          </div>
        </div>

        {data ? (
          <div
            aria-busy={isPlaceholderData}
            className={cn(
              'flex flex-col gap-4 transition-opacity',
              // The last period stays until the next one is here
              isPlaceholderData && 'opacity-50',
            )}
          >
            <SectionCard title={t('chart.title')} icon={ChartSpline}>
              <SalesChart columns={data.columns} range={data.range} />
            </SectionCard>
            <div className="grid gap-4 md:grid-cols-2">
              <TopProducts products={data.products} />
              <TopCustomers customers={data.customers} />
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-col items-start gap-3 text-sm">
            <p role="alert">
              {t('loadFailed', { message: apiErrorMessage(error) })}
            </p>
            <Button
              variant="outline"
              size="sm"
              disabled={isFetching}
              onClick={() => refetch()}
            >
              {t('retry')}
            </Button>
          </div>
        ) : (
          <div className="flex min-h-96 items-center justify-center">
            <Spinner />
          </div>
        )}
      </section>
    </div>
  )
}
