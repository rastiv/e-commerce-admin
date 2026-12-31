import * as z from 'zod'
import { CUSTOMER_SEGMENTS } from 'shopdesk-shared/customers'
import { DISCOUNT_CODE, DISCOUNT_TYPES } from 'shopdesk-shared/discounts'
import { translationKey } from '@/lib/i18n'
import {
  firstMinuteOf,
  isLocalMinute,
  lastMinuteOf,
  minuteEnd,
  minuteStart,
  toTime,
} from '@/lib/moments'
import { parsePrice, toPriceText } from '@/lib/price'
import type { DiscountType } from 'shopdesk-shared/discounts'
import type { Discount, DiscountInput } from '@/types/discount'

const MAX_USES = 1_000_000

// A whole number from 1, or null for a text that is not one
const parseWhole = (text: string, max: number) => {
  const number = /^\d{1,7}$/.test(text.trim()) ? Number(text) : 0
  return number >= 1 && number <= max ? number : null
}

// An amount from 0.01, in cents
const parseAmount = (text: string) => parsePrice(text) || null

const parseValue = (type: DiscountType, text: string) =>
  type === 'percent' ? parseWhole(text, 100) : parseAmount(text)

const isValue = (type: DiscountType, text: string) =>
  parseValue(type, text) !== null

// Checked together with the other fields, not only once they are valid
const when = () => true

const isEmptyOr = (parse: (text: string) => number | null) => (text: string) =>
  text.trim() === '' || parse(text) !== null

const minute = z
  .string()
  .transform((text) => {
    const [day, time = ''] = text.split('T')
    return day && `${day}T${toTime(time)}`
  })
  .refine((text) => text === '' || isLocalMinute(text), {
    error: translationKey('validation.time'),
  })

// The same rules as the API's, in server/src/discounts/fields.ts, checked
// first here to show the messages next to the fields. The limit of uses cannot
// go below those a discount already has.
export const discountFormSchema = (usedCount = 0) =>
  z
    .object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(DISCOUNT_CODE, translationKey('validation.discountCode')),
      description: z
        .string()
        .trim()
        .max(200, translationKey('validation.tooLong')),
      type: z.enum(DISCOUNT_TYPES),
      value: z.string(),
      minTotal: z
        .string()
        .refine(isEmptyOr(parseAmount), translationKey('validation.amount')),
      segments: z.array(z.enum(CUSTOMER_SEGMENTS)),
      // Minutes as 'YYYY-MM-DDTHH:mm', both included, or ''
      startsAt: minute,
      endsAt: minute,
      maxUses: z
        .string()
        .refine(
          isEmptyOr((text) => parseWhole(text, MAX_USES)),
          translationKey('validation.maxUses'),
        )
        .refine((text) => text.trim() === '' || Number(text) >= usedCount, {
          error: translationKey('validation.maxUsesBelow'),
        }),
      oncePerCustomer: z.boolean(),
      isActive: z.boolean(),
    })
    .refine(({ type, value }) => type !== 'percent' || isValue(type, value), {
      path: ['value'],
      error: translationKey('validation.percent'),
      when,
    })
    .refine(({ type, value }) => type !== 'amount' || isValue(type, value), {
      path: ['value'],
      error: translationKey('validation.amount'),
      when,
    })
    .refine(
      ({ startsAt, endsAt }) =>
        !isLocalMinute(startsAt) ||
        !isLocalMinute(endsAt) ||
        endsAt >= startsAt,
      {
        path: ['endsAt'],
        error: translationKey('validation.endBeforeStart'),
        when,
      },
    )
export type DiscountFormType = z.infer<ReturnType<typeof discountFormSchema>>

export const toDiscountFormValues = (
  discount?: Discount,
): DiscountFormType => ({
  code: discount?.code ?? '',
  description: discount?.description ?? '',
  type: discount?.type ?? 'percent',
  value: !discount
    ? ''
    : discount.type === 'percent'
      ? String(discount.value)
      : toPriceText(discount.value),
  minTotal: discount?.minTotal ? toPriceText(discount.minTotal) : '',
  segments: discount?.segments ?? [],
  startsAt: discount?.startsAt ? firstMinuteOf(discount.startsAt) : '',
  endsAt: discount?.endsAt ? lastMinuteOf(discount.endsAt) : '',
  maxUses: discount?.maxUses ? String(discount.maxUses) : '',
  oncePerCustomer: discount?.oncePerCustomer ?? false,
  isActive: discount?.isActive ?? true,
})

// A time that did not change keeps its exact moment, which may have seconds
export const toDiscountBody = (
  values: DiscountFormType,
  discount?: Discount,
): DiscountInput => {
  const before = toDiscountFormValues(discount)
  const { startsAt, endsAt } = values
  return {
    code: values.code,
    description: values.description || null,
    type: values.type,
    value: parseValue(values.type, values.value) as number,
    minTotal: parseAmount(values.minTotal),
    segments: values.segments,
    startsAt:
      discount && startsAt === before.startsAt
        ? discount.startsAt
        : startsAt
          ? minuteStart(startsAt)
          : null,
    endsAt:
      discount && endsAt === before.endsAt
        ? discount.endsAt
        : endsAt
          ? minuteEnd(endsAt)
          : null,
    maxUses: parseWhole(values.maxUses, MAX_USES),
    oncePerCustomer: values.oncePerCustomer,
    isActive: values.isActive,
  }
}
