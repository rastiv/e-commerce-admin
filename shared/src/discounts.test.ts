import { describe, expect, it } from 'vitest'
import {
  DISCOUNT_CODE,
  discountOn,
  discountRefusal,
  discountStatus,
  returnedTotalOf,
} from './discounts'

const now = '2026-12-30T12:00:00.000Z'
const discount = {
  isActive: true,
  startsAt: '2026-12-01T00:00:00.000Z',
  endsAt: '2027-01-01T00:00:00.000Z',
  maxUses: 10,
  usedCount: 3,
  minTotal: 5000,
  segments: ['no_orders', 'lapsed'] as const,
  oncePerCustomer: true,
}
const order = {
  itemsTotal: 5000,
  segment: 'lapsed' as const,
  hasUsedIt: false,
}

describe('discountOn', () => {
  it('takes a percent, in whole cents', () => {
    expect(discountOn(4990, { type: 'percent', value: 10 })).toBe(499)
    expect(discountOn(3333, { type: 'percent', value: 15 })).toBe(500)
  })

  it('takes an amount, but never more than the items cost', () => {
    expect(discountOn(4990, { type: 'amount', value: 500 })).toBe(500)
    expect(discountOn(300, { type: 'amount', value: 500 })).toBe(300)
  })
})

describe('returnedTotalOf', () => {
  const money = { itemsTotal: 10000, discountTotal: 1000 }

  it('gives back what was paid for the items, not their price', () => {
    expect(
      returnedTotalOf(money, [
        { price: 3000, returnedQuantity: 1 },
        { price: 7000, returnedQuantity: 0 },
      ]),
    ).toBe(2700)
  })

  it('adds up to the whole order, however the cents round', () => {
    const odd = { itemsTotal: 9999, discountTotal: 1000 }
    const back = (quantity: number) =>
      returnedTotalOf(odd, [{ price: 3333, returnedQuantity: quantity }])
    expect(back(3)).toBe(8999)
    expect(back(1)).toBeLessThan(back(2))
  })

  it('is the price when there is no discount, and 0 for free items', () => {
    const items = [{ price: 3000, returnedQuantity: 2 }]
    expect(returnedTotalOf({ itemsTotal: 6000, discountTotal: 0 }, items)).toBe(
      6000,
    )
    expect(
      returnedTotalOf({ itemsTotal: 0, discountTotal: 0 }, [
        { price: 0, returnedQuantity: 1 },
      ]),
    ).toBe(0)
  })
})

describe('discountStatus', () => {
  it('follows from the switch, the dates and the uses', () => {
    expect(discountStatus(discount, now)).toBe('active')
    expect(discountStatus({ ...discount, isActive: false }, now)).toBe(
      'inactive',
    )
    expect(discountStatus({ ...discount, usedCount: 10 }, now)).toBe('used_up')
    // The end itself no longer counts, and the start does
    expect(discountStatus({ ...discount, endsAt: now }, now)).toBe('expired')
    expect(discountStatus({ ...discount, startsAt: now }, now)).toBe('active')
    expect(
      discountStatus({ ...discount, startsAt: discount.endsAt }, now),
    ).toBe('scheduled')
  })
})

describe('discountRefusal', () => {
  it('lets through an order that fits', () => {
    expect(discountRefusal(discount, order, now)).toBeNull()
    expect(
      discountRefusal(
        { ...discount, segments: [] },
        { ...order, segment: 'vip' },
        now,
      ),
    ).toBeNull()
  })

  it('names what does not fit', () => {
    const refusal = (rules: object, more: object = {}) =>
      discountRefusal({ ...discount, ...rules }, { ...order, ...more }, now)
    expect(refusal({ isActive: false })).toBe('unknown')
    expect(refusal({ endsAt: now })).toBe('expired')
    expect(refusal({}, { segment: 'vip' })).toBe('segment')
    expect(refusal({}, { hasUsedIt: true })).toBe('already_used')
    expect(refusal({ oncePerCustomer: false }, { hasUsedIt: true })).toBeNull()
    expect(refusal({}, { itemsTotal: 4999 })).toBe('min_total')
  })
})

describe('DISCOUNT_CODE', () => {
  it('takes letters, digits, - and _', () => {
    expect(
      ['WELCOME10', 'NEW-YEAR_27'].every((c) => DISCOUNT_CODE.test(c)),
    ).toBe(true)
    expect(
      ['AB', '-SALE', 'TEN %', 'ЛЯТО10', 'summer10'].some((c) =>
        DISCOUNT_CODE.test(c),
      ),
    ).toBe(false)
  })
})
