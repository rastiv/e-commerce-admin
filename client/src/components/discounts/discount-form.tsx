import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { CUSTOMER_SEGMENTS } from 'shopdesk-shared/customers'
import { DISCOUNT_TYPES } from 'shopdesk-shared/discounts'
import { useMoney } from '@/hooks/use-money'
import { toTime } from '@/lib/moments'
import { cn, parseISODate } from '@/lib/utils'
import { CMInput } from '../common/cm-input'
import { CMSelect } from '../common/cm-select'
import { CMSwitchBox } from '../common/cm-switch-box'
import { DateFilter } from '../common/date-filter'
import { toggleChipClassName } from '../common/toggle-chip'
import { SegmentIcon } from '../customers/customer-badges'
import {
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Input } from '../ui/input'
import type { Matcher } from 'react-day-picker'
import type { DiscountFormType } from '@/schemas/discount-form'

export function DiscountForm() {
  const { t } = useTranslation(['discounts', 'customers'])
  const { withCurrency } = useMoney()
  const { control } = useFormContext<DiscountFormType>()
  const type = useWatch({ control, name: 'type' })

  return (
    <>
      <CMInput
        inputName="code"
        label={t('fields.code')}
        placeholder="SUMMER10"
        autoComplete="off"
        // Saved in upper case, whatever is typed
        className="uppercase placeholder:normal-case"
      />
      <CMInput
        inputName="description"
        label={t('fields.description')}
        autoComplete="off"
      />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMSelect
          inputName="type"
          label={t('fields.type')}
          data={DISCOUNT_TYPES.map((value) => ({
            value,
            label: t(`types.${value}`),
          }))}
        />
        <CMInput
          inputName="value"
          label={
            type === 'percent'
              ? `${t('fields.percent')} (%)`
              : withCurrency(t('fields.amount'))
          }
          inputMode={type === 'percent' ? 'numeric' : 'decimal'}
          autoComplete="off"
        />
      </div>

      <SegmentsField />
      <PeriodField />

      <div className="flex items-start gap-3 sm:gap-6">
        <CMInput
          inputName="minTotal"
          label={withCurrency(t('fields.minTotal'))}
          placeholder={t('fields.noLimit')}
          inputMode="decimal"
          autoComplete="off"
        />
        <CMInput
          inputName="maxUses"
          label={t('fields.maxUses')}
          placeholder={t('fields.noLimit')}
          inputMode="numeric"
          autoComplete="off"
        />
      </div>

      <CMSwitchBox
        inputName="oncePerCustomer"
        label={t('fields.oncePerCustomer')}
      />
      <CMSwitchBox
        inputName="isActive"
        label={t('fields.isActive')}
        description={t('fields.isActiveHint')}
      />
    </>
  )
}

function SegmentsField() {
  const { t } = useTranslation(['discounts', 'customers'])
  const { control } = useFormContext<DiscountFormType>()
  return (
    <FormField
      control={control}
      name="segments"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-base">{t('fields.segments')}</FormLabel>
          <ToggleGroup
            multiple
            aria-label={t('fields.segments')}
            value={field.value}
            onValueChange={(chosen) =>
              // In the order of the list, so that a segment taken out and put
              // back leaves the form unchanged
              field.onChange(
                CUSTOMER_SEGMENTS.filter((segment) => chosen.includes(segment)),
              )
            }
            className="flex flex-wrap gap-2"
          >
            {CUSTOMER_SEGMENTS.map((segment) => (
              <Toggle
                key={segment}
                value={segment}
                className={`${toggleChipClassName} [&_svg]:size-4`}
              >
                <SegmentIcon segment={segment} />
                {t(`customers:segments.${segment}`)}
              </Toggle>
            ))}
          </ToggleGroup>
          <FormDescription>{t('fields.segmentsHint')}</FormDescription>
        </FormItem>
      )}
    />
  )
}

// Discounts are planned ahead, at most this many years
const YEARS_AHEAD = 5

// Two moments, to the minute, and each may be left out
function PeriodField() {
  const { t } = useTranslation('discounts')
  const { control } = useFormContext<DiscountFormType>()
  const [startsAt, endsAt] = useWatch({ control, name: ['startsAt', 'endsAt'] })
  const [startDay] = startsAt.split('T')
  const [endDay] = endsAt.split('T')
  return (
    <div role="group" aria-label={t('fields.period')} className="grid gap-1.25">
      <span className="text-base font-medium">{t('fields.period')}</span>
      <div className="grid items-start gap-3 sm:grid-cols-2 sm:gap-6">
        <MomentField
          name="startsAt"
          label={t('fields.from')}
          timeLabel={t('fields.startTime')}
          defaultTime="00:00"
          disabled={endDay ? { after: parseISODate(endDay) } : undefined}
        />
        <MomentField
          name="endsAt"
          label={t('fields.to')}
          timeLabel={t('fields.endTime')}
          defaultTime="23:59"
          disabled={startDay ? { before: parseISODate(startDay) } : undefined}
          openOn={startDay ? parseISODate(startDay) : undefined}
        />
      </div>
    </div>
  )
}

// A day, and its time once it is chosen
function MomentField({
  name,
  label,
  timeLabel,
  defaultTime,
  disabled,
  openOn,
}: {
  name: 'startsAt' | 'endsAt'
  label: string
  timeLabel: string
  defaultTime: string
  disabled?: Matcher
  openOn?: Date
}) {
  const { control } = useFormContext<DiscountFormType>()
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const [day, time = defaultTime] = field.value
          ? field.value.split('T')
          : []
        return (
          <FormItem>
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <DateFilter
                  label={label}
                  value={day}
                  onChange={(chosen) =>
                    field.onChange(chosen ? `${chosen}T${time}` : '')
                  }
                  disabled={disabled}
                  endMonth={
                    new Date(new Date().getFullYear() + YEARS_AHEAD, 11)
                  }
                  openOn={openOn}
                />
              </div>
              {day && (
                <Input
                  ref={field.ref}
                  // Not type="time", which shows AM and PM by the browser's
                  // language, whatever the app's is
                  inputMode="numeric"
                  autoComplete="off"
                  allowed={/^[\d:.]*$/}
                  maxLength={5}
                  placeholder={defaultTime}
                  aria-label={timeLabel}
                  aria-invalid={fieldState.invalid}
                  value={time}
                  onChange={({ target }) =>
                    field.onChange(`${day}T${target.value}`)
                  }
                  onBlur={() => {
                    if (toTime(time) !== time) {
                      field.onChange(`${day}T${toTime(time)}`)
                    }
                    field.onBlur()
                  }}
                  className="w-18 shrink-0 text-center tabular-nums"
                />
              )}
            </div>
            <FormMessage
              // On a phone the end is right below the start
              className={cn(name === 'startsAt' && 'max-sm:mb-0')}
            />
          </FormItem>
        )
      }}
    />
  )
}
