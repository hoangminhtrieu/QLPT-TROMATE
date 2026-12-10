import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

// Rules suite for the post-audit Sprint 07 work: HOUSE fee allocation, replacement invoices,
// database duplicate guard, DECIMAL storage and amount limits. HTTP-level; every row carries the `run` prefix.
const run = `rul-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof account>>
let landlord: Acct
let outsider: Acct
let tenants: Acct[]
let houseId: number
let zeroHouseId: number
const contracts: Record<string, number> = {}
const rooms: Record<string, number> = {}

async function account(name: string, role: string) {
  const user = await prisma.user.create({ data: { email: `${run}-${name}@example.test`, fullName: name, roles: role, passwordHash: 'fixture-unused' } })
  return { ...user, token: jwt.sign({ id: user.id, email: user.email, roles: [role], tokenVersion: user.tokenVersion }, process.env.JWT_SECRET!) }
}

function api(path: string, method = 'GET', body?: unknown, token: string | null = landlord.token) {
  return fetch(`${base}/api/v1/invoices${path}`, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}
const json = async (res: Response) => (await res.json()) as any
const draft = (key: string, period: string, token = landlord.token) => api('/owner', 'POST', { contractId: contracts[key], periodMonth: period }, token)
const preview = async (key: string, period: string) => (await json(await api('/owner/preview', 'POST', { contractId: contracts[key], periodMonth: period }))).data
const lineOf = (inv: any, text: string) => inv.items.filter((i: any) => String(i.description).includes(text))

async function mkRoom(h: number, code: string, key: string, status: string, opts: { tenant?: Acct; start?: string; end?: string | null; rent?: number } = {}) {
  const room = await prisma.room.create({ data: { houseId: h, roomNumber: code, monthlyRent: 1 } })
  rooms[key] = room.id
  if (status) {
    const c = await prisma.contract.create({
      data: {
        roomId: room.id, landlordId: landlord.id, tenantId: opts.tenant?.id ?? tenants[0].id,
        startDate: new Date(opts.start ?? '2026-01-01'), endDate: opts.end === null ? null : new Date(opts.end ?? '2026-12-31'),
        monthlyRent: opts.rent ?? 2_000_000, deposit: 0, status,
      },
    })
    contracts[key] = c.id
  }
}

beforeAll(async () => {
  process.env.JWT_SECRET ??= 'isolated-invoice-rules-fixture'
  landlord = await account('owner', 'LANDLORD')
  outsider = await account('outsider', 'LANDLORD')
  tenants = await Promise.all([1, 2, 3, 4].map((i) => account(`tenant${i}`, 'TENANT')))

  const house = await prisma.house.create({ data: { ownerId: landlord.id, name: `${run}-main`, address: 'Rules fixture' } })
  houseId = house.id
  await prisma.serviceFee.create({ data: { houseId, name: `${run}-common`, unit: 'HOUSE', price: 100_000, effectiveFrom: new Date('2026-01-01'), effectiveTo: new Date('2026-12-31') } })

  // eligible for 2026-12: A1, A2 (open-ended), A10. Not eligible: E1 (ENDED), F1 (starts 2027), N1 (no contract)
  await mkRoom(houseId, 'A1', 'A1', 'ACTIVE', { tenant: tenants[0] })
  await mkRoom(houseId, 'A2', 'A2', 'ACTIVE', { tenant: tenants[1], end: null })
  await mkRoom(houseId, 'A10', 'A10', 'ACTIVE', { tenant: tenants[2] })
  await mkRoom(houseId, 'E1', 'E1', 'ENDED', { tenant: tenants[3] })
  await mkRoom(houseId, 'F1', 'F1', 'ACTIVE', { tenant: tenants[3], start: '2027-03-01', end: '2027-12-31' })
  await mkRoom(houseId, 'N1', 'N1', '')

  const zero = await prisma.house.create({ data: { ownerId: landlord.id, name: `${run}-zero`, address: 'Rules fixture 2' } })
  zeroHouseId = zero.id
  await mkRoom(zeroHouseId, 'Z0', 'Z0', 'ACTIVE', { tenant: tenants[0], rent: 100_000 })
  await prisma.utilityAdjustment.create({ data: { roomId: rooms.Z0, periodMonth: '2026-12', description: 'Giảm hết', amount: -100_000, createdBy: landlord.id } })
  await mkRoom(zeroHouseId, 'Z1', 'ZBIG', 'ACTIVE', { tenant: tenants[1], rent: 9_999_999_999 })
  await mkRoom(zeroHouseId, 'Z2', 'ZOVER', 'ACTIVE', { tenant: tenants[2], rent: 10_000_000_000 })

  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  base = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())))
  if (landlord) {
    await prisma.invoice.updateMany({ where: { contract: { landlordId: landlord.id } }, data: { replacesInvoiceId: null } })
    await prisma.invoice.deleteMany({ where: { contract: { landlordId: landlord.id } } })
    await prisma.auditLog.deleteMany({ where: { userId: landlord.id } })
    await prisma.contract.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.serviceFee.deleteMany({ where: { houseId: { in: [houseId, zeroHouseId] } } })
    await prisma.utilityRate.deleteMany({ where: { houseId: { in: [houseId, zeroHouseId] } } })
    await prisma.house.deleteMany({ where: { ownerId: landlord.id } })
  }
  await prisma.user.deleteMany({ where: { email: { startsWith: run } } })
  await prisma.$disconnect()
})

describe('HOUSE fee allocation [US-064]', () => {
  const shares: Record<string, number> = {}
  const original: Record<string, number> = {}

  it('splits 100,000 over the 3 rooms with an ACTIVE contract: remainder to the first room in natural order (A1, A2, A10)', async () => {
    for (const key of ['A1', 'A2', 'A10']) {
      const res = await draft(key, '2026-12')
      expect(res.status).toBe(201)
      const inv = (await json(res)).data
      original[key] = inv.id
      const common = lineOf(inv, `${run}-common`)
      expect(common).toHaveLength(1) // never charged twice on one invoice
      shares[key] = common[0].amount
      expect(common[0].description).toMatch(/chia 3 phòng/)
    }
    expect([shares.A1, shares.A2, shares.A10]).toEqual([33_334, 33_333, 33_333])
    expect(shares.A1 + shares.A2 + shares.A10).toBe(100_000) // allocated total equals the original fee
  })

  it('rooms outside the eligible set neither receive a share nor change the divisor', async () => {
    expect((await draft('E1', '2026-12')).status).toBe(409) // ENDED contract cannot be invoiced
    const future = await preview('F1', '2026-12') // ACTIVE contract that only starts in 2027
    expect(lineOf(future, `${run}-common`)).toHaveLength(0)
    expect(future.warnings.join(' ')).toMatch(/không có hợp đồng ACTIVE trong kỳ/)
    // E1, F1 and N1 exist in the house, yet the divisor stayed 3 (see previous test)
  })

  it('a replacement invoice does not charge the HOUSE fee twice', async () => {
    const inv = (await json(await api(`/owner/${original.A1}/issue`, 'POST'))).data
    expect(inv.status).toBe('ISSUED')
    const res = await json(await api(`/owner/${original.A1}/replace`, 'POST', { reason: 'Kiểm tra phân bổ' }))
    const replacement = res.data.replacement
    expect(lineOf(replacement, `${run}-common`)).toHaveLength(1)
    expect(lineOf(replacement, `${run}-common`)[0].amount).toBe(33_334)
    // effective (non-VOID) invoices of the 3 rooms still allocate exactly the fee
    const effective = await prisma.invoiceItem.findMany({
      where: { description: { contains: `${run}-common` }, invoice: { status: { not: 'VOID' }, periodMonth: '2026-12', contract: { landlordId: landlord.id } } },
    })
    expect(effective.reduce((s, i) => s + Number(i.amount), 0)).toBe(100_000)
    original.A1 = replacement.id
  })

  it('a fee that is not a whole number of dong is rounded half-up before splitting, with a warning', async () => {
    const odd = await prisma.serviceFee.create({ data: { houseId, name: `${run}-odd`, unit: 'HOUSE', price: 100_000.5, effectiveFrom: new Date('2026-01-01'), effectiveTo: new Date('2026-12-31') } })
    try {
      const p = await preview('A1', '2026-12')
      const line = lineOf(p, `${run}-odd`)[0]
      expect(line.amount).toBe(33_334) // 100,001 = 33,333 x 3 + 2 -> A1 and A2 get the extra dong
      expect(p.warnings.join(' ')).toMatch(/không phải số đồng nguyên/)
    } finally {
      await prisma.serviceFee.delete({ where: { id: odd.id } })
    }
  })

  it('an open-ended contract (no end date) counts as eligible', async () => {
    const p = await preview('A2', '2026-12')
    expect(lineOf(p, `${run}-common`)[0].amount).toBe(33_333)
  })

  it('water PER_PERSON: uses effective-dated house UtilityRate when consistent, and rejects conflicting meter/reading sources (409 WATER_BILLING_CONFLICT)', async () => {
    // 1. Consistent PER_PERSON via house UtilityRate (no water meter on room A10; 1 primary tenant + 1 co-occupant = 2 persons)
    await prisma.contractOccupant.create({ data: { contractId: contracts.A10, tenantId: tenants[3].id } })
    await prisma.utilityRate.create({ data: { houseId, type: 'WATER', price: 85_000, effectiveFrom: new Date('2026-01-01'), billingMode: 'PER_PERSON' } })
    try {
      const ok = await preview('A10', '2026-11')
      const waterLine = ok.items.find((i: any) => i.itemType === 'WATER')
      expect(waterLine).toMatchObject({ quantity: 2, unitPrice: 85_000, amount: 170_000 })

      // 2. Conflict: house UtilityRate is PER_PERSON, but room A10 has an active METERED water meter -> must NOT auto-pick
      const meteredMeter = await prisma.utilityMeter.create({
        data: { houseId, roomId: rooms.A10, type: 'WATER', meterCode: `${run}-wm`, billingMode: 'METERED', startedAt: new Date('2026-01-01') },
      })
      const conflict1 = await api('/owner/preview', 'POST', { contractId: contracts.A10, periodMonth: '2026-11' })
      expect(conflict1.status).toBe(409)
      expect((await json(conflict1)).error.code).toBe('WATER_BILLING_CONFLICT')
      expect((await draft('A10', '2026-11')).status).toBe(409)
      await prisma.utilityMeter.delete({ where: { id: meteredMeter.id } })

      // 3. Conflict: house UtilityRate is METERED, but room A10 has an active PER_PERSON water config -> must NOT auto-pick
      await prisma.utilityRate.updateMany({ where: { houseId, type: 'WATER' }, data: { price: 15_000, billingMode: 'METERED' } })
      const perPersonMeter = await prisma.utilityMeter.create({
        data: { houseId, roomId: rooms.A10, type: 'WATER', meterCode: `${run}-wp`, billingMode: 'PER_PERSON', startedAt: new Date('2026-01-01') },
      })
      const conflict2 = await api('/owner/preview', 'POST', { contractId: contracts.A10, periodMonth: '2026-11' })
      expect(conflict2.status).toBe(409)
      expect((await json(conflict2)).error.code).toBe('WATER_BILLING_CONFLICT')

      // 4. Conflict: both house UtilityRate and room config are PER_PERSON, YET a metered water reading exists in the same period (US-052)
      await prisma.utilityRate.updateMany({ where: { houseId, type: 'WATER' }, data: { price: 85_000, billingMode: 'PER_PERSON' } })
      await prisma.utilityReading.create({
        data: { meterId: perPersonMeter.id, roomId: rooms.A10, periodMonth: '2026-11', previousIndex: 0, currentIndex: 10, consumption: 10, recordedBy: landlord.id },
      })
      const conflict3 = await api('/owner/preview', 'POST', { contractId: contracts.A10, periodMonth: '2026-11' })
      expect(conflict3.status).toBe(409)
      expect((await json(conflict3)).error.code).toBe('WATER_BILLING_CONFLICT')
      await prisma.utilityMeter.delete({ where: { id: perPersonMeter.id } }) // cascades reading
    } finally {
      await prisma.contractOccupant.deleteMany({ where: { contractId: contracts.A10, tenantId: tenants[3].id } })
      await prisma.utilityMeter.deleteMany({ where: { roomId: rooms.A10, type: 'WATER' } })
      await prisma.utilityRate.deleteMany({ where: { houseId, type: 'WATER' } })
    }
  })
})

describe('service fee configuration period [US-064]', () => {
  const fee = (name: string, from: string, to: string, price = 70_000) =>
    prisma.serviceFee.create({ data: { houseId, name: `${run}-${name}`, unit: 'ROOM', price, effectiveFrom: new Date(from), effectiveTo: new Date(to) } })

  it('bills each fee as its own line only for the periods its configuration covers (boundaries included)', async () => {
    await fee('future', '2027-01-01', '2027-12-31')
    await fee('ended', '2026-01-01', '2026-06-30', 80_000)
    await fee('midyear', '2026-06-15', '2026-09-30', 90_000)
    try {
      const names = (p: any) => p.items.filter((i: any) => i.itemType === 'SERVICE').map((i: any) => i.description)
      const dec2026 = names(await preview('A1', '2026-12'))
      expect(dec2026.some((d: string) => d.includes('future') || d.includes('ended') || d.includes('midyear'))).toBe(false)

      const jun = names(await preview('A1', '2026-06')) // 'ended' stops on the 30th, 'midyear' starts on the 15th: both overlap June
      expect(jun.some((d: string) => d.includes('-ended'))).toBe(true)
      expect(jun.some((d: string) => d.includes('-midyear'))).toBe(true)

      const may = names(await preview('A1', '2026-05')) // before 'midyear' starts
      expect(may.some((d: string) => d.includes('-ended'))).toBe(true)
      expect(may.some((d: string) => d.includes('-midyear'))).toBe(false)

      const jul = names(await preview('A1', '2026-07')) // after 'ended' stopped
      expect(jul.some((d: string) => d.includes('-ended'))).toBe(false)
      expect(jul.some((d: string) => d.includes('-midyear'))).toBe(true)

      const jan27 = names(await preview('A1', '2027-01'))
      expect(jan27.some((d: string) => d.includes('-future'))).toBe(true)
    } finally {
      await prisma.serviceFee.deleteMany({ where: { houseId, name: { in: [`${run}-future`, `${run}-ended`, `${run}-midyear`] } } })
    }
  })
})

describe('replacement invoices [US-066, US-067]', () => {
  let a2: number
  let a10: number
  let a1Original: number

  it('only ISSUED invoices can be replaced, and only by the owner with a reason', async () => {
    a2 = (await prisma.invoice.findFirstOrThrow({ where: { contractId: contracts.A2, periodMonth: '2026-12' } })).id
    a10 = (await prisma.invoice.findFirstOrThrow({ where: { contractId: contracts.A10, periodMonth: '2026-12' } })).id
    expect((await api(`/owner/${a2}/replace`, 'POST', { reason: 'x' })).status).toBe(409) // still DRAFT
    await api(`/owner/${a2}/issue`, 'POST')
    await api(`/owner/${a10}/issue`, 'POST')
    expect((await api(`/owner/${a2}/replace`, 'POST', { reason: 'x' }, outsider.token)).status).toBe(404)
    expect((await api(`/owner/${a2}/replace`, 'POST', { reason: '  ' })).status).toBe(400)
    expect((await api(`/owner/${a2}/replace`, 'POST', { reason: 'x' }, tenants[1].token)).status).toBe(403)
    expect((await api(`/owner/${a2}/replace`, 'POST', undefined, null)).status).toBe(401)
  })

  it('voids the original with history and links a recomputed DRAFT; the original is preserved', async () => {
    a1Original = (await prisma.invoice.findFirstOrThrow({ where: { contractId: contracts.A1, periodMonth: '2026-12', status: 'VOID' } })).id
    const original = await prisma.invoice.findUniqueOrThrow({ where: { id: a1Original }, include: { items: true, replacedBy: true } })
    expect(original.status).toBe('VOID')
    expect(original.voidReason).toBe('Kiểm tra phân bổ')
    expect(original.voidedBy).toBe(landlord.id)
    expect(original.voidedAt).toBeTruthy()
    expect(original.items.length).toBeGreaterThan(0)
    expect(original.replacedBy).toHaveLength(1)
    expect(original.replacedBy[0].status).toBe('DRAFT')
    expect(JSON.parse(original.snapshot!).items.length).toBe(original.items.length) // frozen issue snapshot kept intact
    const logs = await prisma.auditLog.findMany({ where: { resourceId: a1Original, userId: landlord.id }, orderBy: { id: 'asc' } })
    expect(logs.map((l) => l.action)).toEqual(['INVOICE_VOIDED', 'INVOICE_REPLACED'])
    expect(JSON.parse(logs[1].changes!).replacementInvoiceId).toBe(original.replacedBy[0].id)
  })

  it('a VOIDed invoice cannot be replaced again, a paid invoice cannot be replaced', async () => {
    expect((await api(`/owner/${a1Original}/replace`, 'POST', { reason: 'again' })).status).toBe(409)
    await prisma.invoice.update({ where: { id: a10 }, data: { paidAmount: 100 } })
    expect((await api(`/owner/${a10}/replace`, 'POST', { reason: 'paid' })).status).toBe(409)
    await prisma.invoice.update({ where: { id: a10 }, data: { paidAmount: 0 } })
  })

  it('is atomic: if the replacement cannot be built, the original stays ISSUED and no history is written', async () => {
    await prisma.contract.update({ where: { id: contracts.A2 }, data: { status: 'ENDED' } })
    const res = await api(`/owner/${a2}/replace`, 'POST', { reason: 'hợp đồng đã kết thúc' })
    expect(res.status).toBe(409)
    expect((await json(res)).error.code).toBe('CONTRACT_NOT_ACTIVE')
    const row = await prisma.invoice.findUniqueOrThrow({ where: { id: a2 } })
    expect(row.status).toBe('ISSUED')
    expect(row.voidedAt).toBeNull()
    expect(await prisma.invoice.count({ where: { replacesInvoiceId: a2 } })).toBe(0)
    expect(await prisma.auditLog.count({ where: { resourceId: a2, userId: landlord.id } })).toBe(0)
    await prisma.contract.update({ where: { id: contracts.A2 }, data: { status: 'ACTIVE' } })
  })

  it('two concurrent replacements of the same invoice: exactly one wins', async () => {
    const [x, y] = await Promise.all([api(`/owner/${a10}/replace`, 'POST', { reason: 'race 1' }), api(`/owner/${a10}/replace`, 'POST', { reason: 'race 2' })])
    expect([x.status, y.status].sort()).toEqual([201, 409])
    expect(await prisma.invoice.count({ where: { replacesInvoiceId: a10 } })).toBe(1)
    expect(await prisma.invoice.count({ where: { contractId: contracts.A10, periodMonth: '2026-12', status: { not: 'VOID' } } })).toBe(1)
  })

  it('the tenant sees both sides of the chain, but never the replacement while it is a DRAFT', async () => {
    const before = (await json(await api('/tenant', 'GET', undefined, tenants[0].token))).data
    const voided = before.find((i: any) => i.id === a1Original)
    expect(voided.status).toBe('VOID')
    expect(voided.replacedBy).toEqual([]) // replacement is still a DRAFT
    const replacementId = (await prisma.invoice.findFirstOrThrow({ where: { replacesInvoiceId: a1Original } })).id
    expect(before.some((i: any) => i.id === replacementId)).toBe(false)

    expect((await api(`/owner/${replacementId}/issue`, 'POST')).status).toBe(200)
    const after = (await json(await api('/tenant', 'GET', undefined, tenants[0].token))).data
    const issued = after.find((i: any) => i.id === replacementId)
    const originalCode = (await prisma.invoice.findUniqueOrThrow({ where: { id: a1Original } })).invoiceCode
    expect(issued.replacesInvoice.invoiceCode).toBe(originalCode)
    expect(after.find((i: any) => i.id === a1Original).replacedBy).toHaveLength(1)
    expect(issued).not.toHaveProperty('snapshot')
  })
})

describe('database guard and decimal storage [US-061, US-065]', () => {
  const dupData = (period: string, code: string, status = 'DRAFT') => ({
    invoiceCode: `${run}-${code}`, contractId: contracts.A1, periodMonth: period, periodStart: new Date('2026-10-01'), periodEnd: new Date('2026-10-31'), totalAmount: 1, status,
  })

  it('the database itself rejects a second effective invoice for one contract and period', async () => {
    await prisma.invoice.create({ data: dupData('2026-10', 'g1') })
    await expect(prisma.invoice.create({ data: dupData('2026-10', 'g2') })).rejects.toThrow(/Unique constraint|invoices_one_effective_per_period/)
    await expect(prisma.invoice.create({ data: dupData('2026-10', 'g3', 'ISSUED') })).rejects.toThrow()
  })

  it('VOID invoices are exempt, so a corrected invoice can follow any number of voided ones', async () => {
    await prisma.invoice.create({ data: dupData('2026-10', 'v1', 'VOID') })
    await prisma.invoice.create({ data: dupData('2026-10', 'v2', 'VOID') })
    expect(await prisma.invoice.count({ where: { contractId: contracts.A1, periodMonth: '2026-10', status: 'VOID' } })).toBe(2)
  })

  it('two simultaneous inserts that bypass the service still yield one effective invoice', async () => {
    const results = await Promise.allSettled([
      prisma.invoice.create({ data: dupData('2026-09', 'r1') }),
      prisma.invoice.create({ data: dupData('2026-09', 'r2') }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
  })

  it('money columns are DECIMAL(12,2)', async () => {
    const cols = (await prisma.$queryRawUnsafe(
      "SELECT CONCAT(TABLE_NAME, '.', COLUMN_NAME) AS name, COLUMN_TYPE AS type FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND ((TABLE_NAME = 'invoices' AND COLUMN_NAME IN ('total_amount','paid_amount')) OR (TABLE_NAME = 'invoice_items' AND COLUMN_NAME IN ('quantity','unit_price','amount')) OR (TABLE_NAME = 'payments' AND COLUMN_NAME = 'amount'))",
    )) as { name: string; type: string }[]
    expect(cols).toHaveLength(6)
    for (const c of cols) expect(c.type, c.name).toBe('decimal(12,2)')
  })
})

describe('boundary amounts [US-065]', () => {
  it('an invoice whose total is exactly 0 is allowed and issues normally', async () => {
    const res = await draft('Z0', '2026-12')
    expect(res.status).toBe(201)
    const inv = (await json(res)).data
    expect(inv.totalAmount).toBe(0)
    expect(inv.items.reduce((s: number, i: any) => s + i.amount, 0)).toBe(0)
    expect((await api(`/owner/${inv.id}/issue`, 'POST')).status).toBe(200)
  })

  it('the largest storable amount round-trips exactly; one dong more is rejected, not truncated', async () => {
    const ok = await draft('ZBIG', '2026-12')
    expect(ok.status).toBe(201)
    const stored = await prisma.invoiceItem.findFirstOrThrow({ where: { invoiceId: (await json(ok)).data.id, itemType: 'RENT' } })
    expect(stored.amount.toString()).toBe('9999999999')
    const over = await draft('ZOVER', '2026-12')
    expect(over.status).toBe(409)
    expect((await json(over)).error.code).toBe('AMOUNT_OUT_OF_RANGE')
  })
})
