import { describe, expect, it } from 'vitest'
import {
  discountFormSchema,
  toDiscountBody,
  toDiscountFormValues,
} from './discount-form'
import type { DiscountFormType } from './discount-form'
import type { Discount } from '@/types/discount'

const SAVED: Discount = {
  id: 6,
  code: 'BLACK20',
  description: null,
  type: 'percent',
  value: 20,
  minTotal: 5000,
  segments: ['vip'],
  // Midnight in UTC, two hours later in Sofia
  startsAt: '2026-11-26T00:00:00.000Z',
  endsAt: '2026-12-01T00:00:00.000Z',
  maxUses: 200,
  oncePerCustomer: true,
  isActive: true,
  status: 'expired',
  usedCount: 18,
  revenue: 90000,
  createdAt: '2026-11-16T08:00:00.000Z',
  updatedAt: '2026-11-16T08:00:00.000Z',
}

const values = (changes: Partial<DiscountFormType> = {}): DiscountFormType => ({
  ...toDiscountFormValues(),
  code: 'spring5',
  value: '5',
  ...changes,
})

const wrongFields = (changes: Partial<DiscountFormType>, usedCount = 0) =>
  discountFormSchema(usedCount)
    .safeParse(values(changes))
    .error?.issues.map(({ path }) => path.join('.')) ?? []

describe('the discount form', () => {
  it('needs only a code and a value', () => {
    const { code } = discountFormSchema().parse(values())
    expect(code).toBe('SPRING5')
    expect(toDiscountBody(values({ code }))).toEqual({
      code: 'SPRING5',
      description: null,
      type: 'percent',
      value: 5,
      minTotal: null,
      segments: [],
      startsAt: null,
      endsAt: null,
      maxUses: null,
      oncePerCustomer: false,
      isActive: true,
    })
  })

  it.each<[string, Partial<DiscountFormType>]>([
    ['code', { code: 'ЛЯТО10' }],
    ['code', { code: 'AB' }],
    ['value', { value: '' }],
    ['value', { value: '0' }],
    ['value', { value: '101' }],
    ['value', { value: '9.5' }],
    ['value', { type: 'amount', value: '0' }],
    ['minTotal', { minTotal: 'x' }],
    ['minTotal', { minTotal: '0' }],
    ['maxUses', { maxUses: '0' }],
    ['maxUses', { maxUses: '1.5' }],
    ['endsAt', { startsAt: '2026-12-05T18:00', endsAt: '2026-12-05T17:59' }],
    // A day whose time was cleared
    ['startsAt', { startsAt: '2026-12-05T' }],
    ['endsAt', { startsAt: '2026-12-05T18:00', endsAt: '2026-12-06T' }],
  ])('refuses the %s of %o', (field, changes) => {
    expect(wrongFields(changes)).toEqual([field])
  })

  it('shows every wrong field at once', () => {
    expect(wrongFields({ code: '', value: '' })).toEqual(['code', 'value'])
  })

  it('refuses a limit below the uses so far', () => {
    expect(wrongFields({ maxUses: '17' }, 18)).toEqual(['maxUses'])
    expect(wrongFields({ maxUses: '18' }, 18)).toEqual([])
    expect(wrongFields({ maxUses: '' }, 18)).toEqual([])
  })

  it('reads an amount in cents', () => {
    expect(
      toDiscountBody(values({ type: 'amount', value: '7,50', minTotal: '40' })),
    ).toMatchObject({ value: 750, minTotal: 4000 })
  })

  it.each([
    ['9:30', '09:30'],
    ['9.30', '09:30'],
    ['1830', '18:30'],
    ['9', '09:00'],
  ])('reads the time %s as %s', (typed, time) => {
    const parsed = discountFormSchema().parse(
      values({ startsAt: `2026-12-05T${typed}` }),
    )
    expect(parsed.startsAt).toBe(`2026-12-05T${time}`)
  })

  it.each(['24:00', '12:60', '7:5', 'noon'])('refuses the time %s', (typed) => {
    expect(wrongFields({ startsAt: `2026-12-05T${typed}` })).toEqual([
      'startsAt',
    ])
  })

  it('sends the chosen minutes as moments, the last one included', () => {
    expect(
      toDiscountBody(
        values({ startsAt: '2026-12-05T09:30', endsAt: '2026-12-05T23:59' }),
      ),
    ).toMatchObject({
      startsAt: '2026-12-05T07:30:00.000Z',
      endsAt: '2026-12-05T22:00:00.000Z',
    })
  })

  it('keeps the exact moment of a time that did not change', () => {
    const saved = { ...SAVED, startsAt: '2026-11-26T00:00:30.000Z' }
    const form = toDiscountFormValues(saved)
    expect(form).toMatchObject({
      startsAt: '2026-11-26T02:00',
      endsAt: '2026-12-01T01:59',
    })
    const { id, status, usedCount, revenue, createdAt, updatedAt, ...input } =
      saved
    expect(toDiscountBody(form, saved)).toEqual(input)
    expect(toDiscountBody({ ...form, endsAt: '' }, saved)).toMatchObject({
      startsAt: saved.startsAt,
      endsAt: null,
    })
  })
})
