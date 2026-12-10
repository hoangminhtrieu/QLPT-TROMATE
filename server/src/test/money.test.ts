import { describe, expect, it } from 'vitest'
import { allocateEvenly, dec, lineAmount, naturalCompare, plainMoney, roundQuantity, roundVnd, sumMoney } from '../utils/money.js'

const n = (v: unknown) => String(v)

describe('money: rounding (ROUND_HALF_UP to whole VND)', () => {
  it('rounds halves up and everything else to the nearest dong', () => {
    expect(n(roundVnd('0.5'))).toBe('1')
    expect(n(roundVnd('1.5'))).toBe('2')
    expect(n(roundVnd('2.5'))).toBe('3')
    expect(n(roundVnd('2.4999'))).toBe('2')
    expect(n(roundVnd('0.49'))).toBe('0')
    expect(n(roundVnd('43207.5'))).toBe('43208')
  })

  it('does not suffer binary floating point errors', () => {
    expect(0.1 + 0.2).not.toBe(0.3) // the JS Number trap this module exists to avoid
    expect(n(sumMoney([0.1, 0.2]))).toBe('0.3')
    expect(n(roundVnd(dec(1.005).mul(1000)))).toBe('1005')
    expect(n(lineAmount('12.345', 3500))).toBe('43208') // 43207.5 exactly
  })

  it('rounds quantities to 2 decimals (ERD DECIMAL(12,2))', () => {
    expect(n(roundQuantity('12.345'))).toBe('12.35')
    expect(n(roundQuantity('296.081'))).toBe('296.08')
    expect(n(roundQuantity('0.004'))).toBe('0')
  })

  it('treats zero as a valid amount', () => {
    expect(n(lineAmount(0, 3500))).toBe('0')
    expect(n(lineAmount(50, 0))).toBe('0')
    expect(n(lineAmount(0, 0))).toBe('0')
    expect(n(roundVnd(0))).toBe('0')
    expect(n(sumMoney([]))).toBe('0')
  })
})

describe('money: line amounts and totals', () => {
  it('multiplies quantity by unit price exactly, then rounds once', () => {
    expect(n(lineAmount(50, 3500))).toBe('175000')
    expect(n(lineAmount('296.08', 3500))).toBe('1036280')
    expect(n(lineAmount('0.01', '0.5'))).toBe('0') // 0.005 dong rounds to 0
    expect(n(lineAmount('1', '0.5'))).toBe('1') // exactly half rounds up
    expect(n(lineAmount(3, '33333.33'))).toBe('100000') // 99999.99 rounds up
  })

  it('keeps the total equal to the sum of already-rounded lines', () => {
    const lines = [lineAmount('12.35', 3500), lineAmount('4.5', 15000), roundVnd('100000.5'), roundVnd('-50000.5')]
    expect(n(sumMoney(lines))).toBe(String(43225 + 67500 + 100001 - 50001)) // halves round away from zero

    // Three lines of 0.4 dong each round to 0, so the invoice total is 0.
    // Rounding the unrounded sum (1.2) would give 1: that is exactly what the rule "total = sum of rounded lines" forbids.
    const rounded = sumMoney([lineAmount('0.4', 1), lineAmount('0.4', 1), lineAmount('0.4', 1)])
    const unrounded = roundVnd(dec('0.4').mul(3))
    expect(n(rounded)).toBe('0')
    expect(n(unrounded)).toBe('1')
  })

  it('handles very large amounts without losing a dong', () => {
    expect(n(sumMoney(['9999999999', '0.99']))).toBe('9999999999.99')
    expect(n(sumMoney(['9999999999.99', '0.01']))).toBe('10000000000')
    // 999,999,999 x 9,999.99 = 9,999,989,990,000.01 (computed by hand) -> 9,999,989,990,000
    expect(n(lineAmount('999999999', '9999.99'))).toBe('9999989990000')
    expect(Number.MAX_SAFE_INTEGER).toBeGreaterThan(9_999_999_999)
  })

  it('sums many small values exactly', () => {
    expect(n(sumMoney(Array.from({ length: 10 }, () => '0.1')))).toBe('1')
    expect(n(sumMoney(Array.from({ length: 1000 }, () => '0.01')))).toBe('10')
  })
})

describe('money: even allocation with stable remainder', () => {
  it('splits 100,000 over 3 so the shares add up exactly', () => {
    expect(allocateEvenly(100_000, 3).map(n)).toEqual(['33334', '33333', '33333'])
  })

  it('gives each remaining dong to a different leading share', () => {
    expect(allocateEvenly(10, 4).map(n)).toEqual(['3', '3', '2', '2'])
    expect(allocateEvenly(7, 7).map(n)).toEqual(Array(7).fill('1'))
    expect(allocateEvenly(5, 1).map(n)).toEqual(['5'])
  })

  it('handles zero and very large totals', () => {
    expect(allocateEvenly(0, 3).map(n)).toEqual(['0', '0', '0'])
    const shares = allocateEvenly('9999999999', 7)
    expect(n(sumMoney(shares))).toBe('9999999999')
  })

  it('always sums to the total and never differs by more than one dong (1,000 random cases)', () => {
    for (let i = 0; i < 1000; i++) {
      const total = Math.floor(Math.random() * 5_000_000_000)
      const parts = 1 + Math.floor(Math.random() * 40)
      const shares = allocateEvenly(total, parts)
      expect(n(sumMoney(shares))).toBe(String(total))
      const values = shares.map((s) => s.toNumber())
      expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1)
      expect([...values].sort((a, b) => b - a)).toEqual(values) // extra dong always go first
    }
  })

  it('rejects invalid input instead of guessing', () => {
    expect(() => allocateEvenly(100, 0)).toThrow(RangeError)
    expect(() => allocateEvenly(100.5, 3)).toThrow(RangeError)
    expect(() => allocateEvenly(100, 2.5)).toThrow(RangeError)
  })
})

describe('money: helpers', () => {
  it('orders room codes naturally and deterministically', () => {
    const rooms = ['A10', 'A2', 'A1', 'B1', 'A02', 'P101', 'P20']
    // numbers compare by value; equal values (A2 vs A02) are ordered shorter-first so the result never depends on input order
    expect([...rooms].sort(naturalCompare)).toEqual(['A1', 'A2', 'A02', 'A10', 'B1', 'P20', 'P101'])
    expect([...rooms].reverse().sort(naturalCompare)).toEqual(['A1', 'A2', 'A02', 'A10', 'B1', 'P20', 'P101'])
    expect(naturalCompare('A1', 'A1')).toBe(0)
  })

  it('converts nested Decimal values to numbers only at the API boundary', () => {
    const out = plainMoney({ total: dec('3285000'), items: [{ amount: dec('0.5') }], when: new Date('2026-01-01'), none: null, text: 'x' })
    expect(out).toEqual({ total: 3285000, items: [{ amount: 0.5 }], when: new Date('2026-01-01'), none: null, text: 'x' })
  })
})
