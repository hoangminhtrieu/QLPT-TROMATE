import { describe, it, expect } from 'vitest'

// Business logic unit tests (pure functions — no DB required)
// Covers: invoice amount, meter reading validation

describe('Invoice calculation', () => {
  function calcElectric(prev: number, curr: number, rate: number) {
    if (curr < prev) throw new Error('currentValue must be >= previousValue')
    return (curr - prev) * rate
  }

  it('calculates electric charge correctly', () => {
    expect(calcElectric(100, 150, 4000)).toBe(200000)
  })

  it('handles zero consumption', () => {
    expect(calcElectric(100, 100, 4000)).toBe(0)
  })

  it('rejects invalid reading (current < previous)', () => {
    expect(() => calcElectric(150, 100, 4000)).toThrow('currentValue must be >= previousValue')
  })
})

describe('Contract overlap check', () => {
  function hasOverlap(
    existing: { start: Date; end: Date },
    candidate: { start: Date; end: Date }
  ) {
    return existing.start < candidate.end && existing.end > candidate.start
  }

  it('detects overlapping contracts', () => {
    const existing = { start: new Date('2026-01-01'), end: new Date('2026-06-30') }
    const candidate = { start: new Date('2026-03-01'), end: new Date('2026-12-31') }
    expect(hasOverlap(existing, candidate)).toBe(true)
  })

  it('allows non-overlapping contracts (sequential)', () => {
    const existing = { start: new Date('2026-01-01'), end: new Date('2026-06-30') }
    const candidate = { start: new Date('2026-07-01'), end: new Date('2026-12-31') }
    expect(hasOverlap(existing, candidate)).toBe(false)
  })

  it('allows non-overlapping contracts (before)', () => {
    const existing = { start: new Date('2026-07-01'), end: new Date('2026-12-31') }
    const candidate = { start: new Date('2026-01-01'), end: new Date('2026-06-30') }
    expect(hasOverlap(existing, candidate)).toBe(false)
  })
})

describe('billingDay validation', () => {
  function isValidBillingDay(day: number) {
    return Number.isInteger(day) && day >= 1 && day <= 28
  }

  it('accepts 1', () => expect(isValidBillingDay(1)).toBe(true))
  it('accepts 28', () => expect(isValidBillingDay(28)).toBe(true))
  it('rejects 0', () => expect(isValidBillingDay(0)).toBe(false))
  it('rejects 29', () => expect(isValidBillingDay(29)).toBe(false))
})
