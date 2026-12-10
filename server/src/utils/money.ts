import { Prisma } from '@prisma/client'

/**
 * Money helpers. All invoice arithmetic goes through Prisma.Decimal (decimal.js), never through JS binary floats.
 * Official rule (approved 2026-12-10, see docs/DECISIONS.md): every invoice line is rounded to a whole VND with
 * ROUND_HALF_UP and the invoice total is the exact sum of the rounded lines.
 */
export type DecimalInput = string | number | Prisma.Decimal

export const dec = (value: DecimalInput): Prisma.Decimal => new Prisma.Decimal(value)
// Resolved lazily on purpose: nothing from `Prisma` may be touched while the module loads, because several suites
// replace '@prisma/client' with a minimal mock and import the whole application.
const halfUp = () => Prisma.Decimal.ROUND_HALF_UP

/** Round to a whole VND, halves away from zero (decimal.js ROUND_HALF_UP). */
export const roundVnd = (value: DecimalInput): Prisma.Decimal => dec(value).toDecimalPlaces(0, halfUp())

/** Quantities (kWh, m³) are stored with 2 decimals (ERD: DECIMAL(12,2)). */
export const roundQuantity = (value: DecimalInput): Prisma.Decimal => dec(value).toDecimalPlaces(2, halfUp())

/** One invoice line: quantity x unit price, rounded to a whole VND. */
export const lineAmount = (quantity: DecimalInput, unitPrice: DecimalInput): Prisma.Decimal =>
  roundVnd(dec(quantity).mul(dec(unitPrice)))

export const sumMoney = (values: DecimalInput[]): Prisma.Decimal => values.reduce<Prisma.Decimal>((sum, v) => sum.plus(v), dec(0))

/**
 * Split a whole-VND total into `parts` shares that add up to exactly `total`.
 * Every share is floor(total / parts); the remaining dong go one each to the first shares (stable order decided by the caller).
 */
export function allocateEvenly(total: DecimalInput, parts: number): Prisma.Decimal[] {
  if (!Number.isInteger(parts) || parts < 1) throw new RangeError('parts must be a positive integer')
  const whole = dec(total)
  if (!whole.isInteger()) throw new RangeError('total must be a whole VND amount')
  const base = whole.divToInt(parts)
  const remainder = whole.minus(base.mul(parts)).toNumber()
  return Array.from({ length: parts }, (_, i) => (i < remainder ? base.plus(1) : base))
}

/** Natural ordering for room codes: "A2" < "A10", ties broken by caller (e.g. id). */
export function naturalCompare(a: string, b: string): number {
  const left = a.match(/\d+|\D+/g) ?? []
  const right = b.match(/\d+|\D+/g) ?? []
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const x = left[i]
    const y = right[i]
    if (/^\d/.test(x) && /^\d/.test(y)) {
      const diff = BigInt(x) - BigInt(y)
      if (diff !== 0n) return diff < 0n ? -1 : 1
      if (x.length !== y.length) return x.length < y.length ? -1 : 1
    } else if (x !== y) {
      return x < y ? -1 : 1
    }
  }
  return left.length - right.length
}

/**
 * API boundary only: turn every Decimal in a result tree into a JSON number.
 * Safe because stored amounts are whole VND well below 2^53; arithmetic never happens on the converted values.
 */
export function plainMoney<T>(value: T): T {
  if (value === null || value === undefined) return value
  if (Prisma.Decimal.isDecimal(value)) return (value as unknown as Prisma.Decimal).toNumber() as unknown as T
  if (value instanceof Date) return value
  if (Array.isArray(value)) return value.map((v) => plainMoney(v)) as unknown as T
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, plainMoney(v)])) as T
  }
  return value
}
