import { describe, expect, it } from 'vitest'
import {
  amountDue,
  isCompleted,
  orderBalance,
  paymentStatusOf,
  returnUntil,
} from './orders'

const order = {
  status: 'delivered' as const,
  total: 30590,
  returnedTotal: 0,
  paidTotal: 0,
  refundedTotal: 0,
}

describe('the money of an order', () => {
  it('is unpaid until the customer pays', () => {
    expect(orderBalance(order)).toBe(30590)
    expect(paymentStatusOf(order)).toBe('unpaid')
    expect(paymentStatusOf({ ...order, paidTotal: 30590 })).toBe('paid')
  })

  it('refunds two of three sizes, and keeps the shipping due', () => {
    const returned = {
      ...order,
      status: 'partially_returned' as const,
      returnedTotal: 20000,
      paidTotal: 30590,
    }
    expect(amountDue(returned)).toBe(10590)
    expect(orderBalance(returned)).toBe(-20000)
    expect(paymentStatusOf(returned)).toBe('paid')
    const refunded = { ...returned, refundedTotal: 20000 }
    expect(orderBalance(refunded)).toBe(0)
    expect(paymentStatusOf(refunded)).toBe('partially_refunded')
  })

  it('asks only for the kept items when they are paid after the return', () => {
    const returned = {
      ...order,
      status: 'partially_returned' as const,
      returnedTotal: 20000,
    }
    expect(orderBalance(returned)).toBe(10590)
    expect(paymentStatusOf({ ...returned, paidTotal: 10590 })).toBe('paid')
  })

  it('refunds everything for a cancelled or a fully returned order', () => {
    for (const status of ['cancelled', 'returned'] as const) {
      const paid = { ...order, status, paidTotal: 30590 }
      expect(orderBalance(paid)).toBe(-30590)
      expect(paymentStatusOf({ ...paid, refundedTotal: 30590 })).toBe(
        'refunded',
      )
      // Nothing was paid, so nothing is due
      expect(orderBalance({ ...order, status })).toBe(0)
    }
  })
})

describe('the time for a return', () => {
  const delivered = {
    ...order,
    paidTotal: 30590,
    returnDays: 15,
    deliveredAt: '2026-12-01T10:00:00.000Z',
  }

  it('runs from the delivery', () => {
    expect(returnUntil(delivered)).toBe('2026-12-16T10:00:00.000Z')
    expect(returnUntil({ ...delivered, deliveredAt: null })).toBeNull()
  })

  it('completes a delivered order when it ends, once nothing is owed', () => {
    const before = new Date('2026-12-16T09:59:00Z')
    const after = new Date('2026-12-16T10:01:00Z')
    expect(isCompleted(delivered, before)).toBe(false)
    expect(isCompleted(delivered, after)).toBe(true)
    expect(isCompleted({ ...delivered, paidTotal: 0 }, after)).toBe(false)
    expect(isCompleted({ ...delivered, status: 'returned' }, after)).toBe(false)
  })
})
