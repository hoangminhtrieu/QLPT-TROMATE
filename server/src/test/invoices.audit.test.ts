import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

// Audit suite for Sprint 07 (US-061..US-070). HTTP-level, scoped to rows created with the `run` prefix.
const run = `aud-${randomUUID().slice(0, 8)}`
let server: Server
let base: string
let houseId: number
let roomA: number
let contractA: number
let roomBig: number
let contractBig: number
let roomNeg: number
let contractNeg: number
let electricMeterA: number
let waterMeterA: number

type Acct = Awaited<ReturnType<typeof account>>
let landlord: Acct
let outsider: Acct
let tenant: Acct
let roommate: Acct
let stranger: Acct
let collab: Acct

async function account(name: string, role: string) {
  const user = await prisma.user.create({
    data: { email: `${run}-${name}@example.test`, fullName: name, roles: role, passwordHash: 'fixture-unused' },
  })
  return {
    ...user,
    token: jwt.sign({ id: user.id, email: user.email, roles: [role], tokenVersion: user.tokenVersion }, process.env.JWT_SECRET!),
  }
}

function api(path: string, method = 'GET', body?: unknown, token: string | null = landlord.token) {
  return fetch(`${base}/api/v1/invoices${path}`, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const json = async (res: Response) => (await res.json()) as any

async function createDraft(contractId: number, periodMonth: string, token = landlord.token) {
  return api('/owner', 'POST', { contractId, periodMonth }, token)
}

beforeAll(async () => {
  process.env.JWT_SECRET ??= 'isolated-invoice-audit-fixture'
  ;[landlord, outsider, tenant, roommate, stranger, collab] = await Promise.all([
    account('owner', 'LANDLORD'), account('outsider', 'LANDLORD'), account('tenant', 'TENANT'),
    account('roommate', 'TENANT'), account('stranger', 'TENANT'), account('collab', 'COLLABORATOR'),
  ])
  const house = await prisma.house.create({ data: { ownerId: landlord.id, name: `${run}-house`, address: 'Audit fixture' } })
  houseId = house.id
  await prisma.utilityRate.create({ data: { houseId, type: 'ELECTRIC', price: 3500, effectiveFrom: new Date('2026-01-01') } })
  await prisma.utilityRate.create({ data: { houseId, type: 'WATER', price: 15000, effectiveFrom: new Date('2026-01-01'), billingMode: 'METERED' } })
  const fee = (name: string, unit: 'ROOM' | 'PERSON' | 'HOUSE', price: number) =>
    prisma.serviceFee.create({ data: { houseId, name, unit, price, effectiveFrom: new Date('2026-01-01'), effectiveTo: new Date('2026-12-31') } })
  await fee(`${run}-wifi`, 'ROOM', 100_000)
  await fee(`${run}-trash`, 'PERSON', 20_000)

  const mkRoom = (n: string, rent: number) => prisma.room.create({ data: { houseId, roomNumber: n, monthlyRent: rent } })
  const mkContract = (roomId: number, tenantId: number, rent: number) => prisma.contract.create({
    data: { roomId, landlordId: landlord.id, tenantId, startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31'), monthlyRent: rent, deposit: 0, status: 'ACTIVE' },
  })
  roomA = (await mkRoom('A1', 3_500_000)).id
  contractA = (await mkContract(roomA, tenant.id, 3_000_000)).id
  await prisma.contractOccupant.create({ data: { contractId: contractA, tenantId: roommate.id } })
  roomBig = (await mkRoom('BIG', 1)).id
  contractBig = (await mkContract(roomBig, tenant.id, 123_456_789)).id
  roomNeg = (await mkRoom('NEG', 1)).id
  contractNeg = (await mkContract(roomNeg, tenant.id, 100_000)).id
  await prisma.utilityAdjustment.create({ data: { roomId: roomNeg, periodMonth: '2026-12', description: 'Giảm lớn', amount: -500_000, createdBy: landlord.id } })

  const e = await prisma.utilityMeter.create({ data: { houseId, roomId: roomA, type: 'ELECTRIC', meterCode: `${run}-E`, startedAt: new Date('2026-01-01') } })
  const w = await prisma.utilityMeter.create({ data: { houseId, roomId: roomA, type: 'WATER', meterCode: `${run}-W`, billingMode: 'METERED', startedAt: new Date('2026-01-01') } })
  electricMeterA = e.id
  waterMeterA = w.id
  const reading = (meterId: number, periodMonth: string, prev: number, cur: number, extra: Record<string, unknown> = {}) =>
    prisma.utilityReading.create({ data: { meterId, roomId: roomA, periodMonth, previousIndex: prev, currentIndex: cur, consumption: cur - prev, recordedBy: landlord.id, ...extra } })
  await reading(electricMeterA, '2026-12', 100, 150)
  await reading(waterMeterA, '2026-12', 10, 14)
  await reading(electricMeterA, '2026-09', 100, 112.345) // fractional kWh: 12.345 x 3500 = 43207.5
  await reading(electricMeterA, '2026-04', 4551.404, 4847.485) // float noise case: naive Math.round(consumption*price) is 1 dong short
  await reading(electricMeterA, '2026-08', 0, 20, { isReset: true, resetReason: 'Thay đồng hồ', resetEvidence: 'BB-01' })

  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  base = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())))
  if (landlord) {
    await prisma.invoice.deleteMany({ where: { contract: { landlordId: landlord.id } } })
    await prisma.contract.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.serviceFee.deleteMany({ where: { houseId } })
    await prisma.utilityRate.deleteMany({ where: { houseId } })
    await prisma.house.deleteMany({ where: { ownerId: landlord.id } })
  }
  await prisma.user.deleteMany({ where: { email: { startsWith: run } } })
  await prisma.$disconnect()
})

describe('access control over HTTP [US-061, US-066, US-067, US-068, US-069, US-070]', () => {
  it('rejects anonymous, tenant and collaborator on owner routes; collaborator on tenant route', async () => {
    expect((await api('/owner', 'GET', undefined, null)).status).toBe(401)
    expect((await api('/owner', 'GET', undefined, tenant.token)).status).toBe(403)
    expect((await api('/owner', 'GET', undefined, collab.token)).status).toBe(403)
    expect((await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-12' }, tenant.token)).status).toBe(403)
    expect((await api('/tenant', 'GET', undefined, collab.token)).status).toBe(403)
    expect((await api('/tenant', 'GET', undefined, null)).status).toBe(401)
  })

  it('public share route needs no login and returns 404 (not 401) for unknown tokens', async () => {
    expect((await api('/public/' + 'a'.repeat(64), 'GET', undefined, null)).status).toBe(404)
    expect((await api('/public/short', 'GET', undefined, null)).status).toBe(404)
  })

  it('validates payload shape (period format, ids)', async () => {
    expect((await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-13' })).status).toBe(400)
    expect((await api('/owner/preview', 'POST', { contractId: 'x', periodMonth: '2026-12' })).status).toBe(400)
    expect((await api('/owner/abc/issue', 'POST')).status).toBe(400)
  })

  it('hides another landlord\'s contracts and invoices (404, never 403/200)', async () => {
    expect((await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-12' }, outsider.token)).status).toBe(404)
    expect((await createDraft(contractA, '2026-12', outsider.token)).status).toBe(404)
  })
})

describe('calculation correctness [US-062, US-063, US-064, US-065]', () => {
  it('US-062/063/064/065: rent from contract snapshot, electric, water, ROOM and PERSON fees, discount; total = sum of lines', async () => {
    await prisma.utilityAdjustment.create({ data: { roomId: roomA, periodMonth: '2026-12', description: 'Giảm trừ', amount: -50_000, createdBy: landlord.id } })
    const res = await json(await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-12' }))
    const byType = (t: string) => res.data.items.filter((i: any) => i.itemType === t)
    expect(byType('RENT')[0].amount).toBe(3_000_000) // contract, not room.monthlyRent 3,500,000
    expect(byType('ELECTRIC')[0].amount).toBe(50 * 3500)
    expect(byType('WATER')[0].amount).toBe(4 * 15_000)
    const services = byType('SERVICE').map((i: any) => [i.quantity, i.amount]).sort()
    expect(services).toEqual([[1, 100_000], [2, 40_000]].sort()) // ROOM x1 ; PERSON x2 (tenant + roommate)
    expect(res.data.items.reduce((s: number, i: any) => s + i.amount, 0)).toBe(res.data.totalAmount)
    expect(res.data.totalAmount).toBe(3_000_000 + 175_000 + 60_000 + 140_000 - 50_000)
  })

  it('US-064: a HOUSE-unit fee is split over the rooms with an ACTIVE contract (500,000 / 3 rooms), remainder to the first room', async () => {
    await prisma.serviceFee.create({ data: { houseId, name: `${run}-house-fee`, unit: 'HOUSE', price: 500_000, effectiveFrom: new Date('2026-01-01'), effectiveTo: new Date('2026-12-31') } })
    try {
      const res = await json(await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-12' }))
      const share = res.data.items.find((i: any) => String(i.description).includes('house-fee'))
      expect(share.amount).toBe(166_667) // rooms A1, BIG, NEG -> natural order, A1 first gets the extra dong
      expect(share.description).toMatch(/chia 3 phòng/)
    } finally {
      await prisma.serviceFee.deleteMany({ where: { houseId, unit: 'HOUSE' } })
    }
  })

  it('US-063: reset reading bills the post-reset consumption', async () => {
    const res = await json(await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-08' }))
    const electric = res.data.items.find((i: any) => i.itemType === 'ELECTRIC')
    expect(electric.quantity).toBe(20)
    expect(electric.amount).toBe(20 * 3500)
  })

  it('US-063: quantity is the exact decimal difference of the indices, rounded half-up to 2 dp, so binary noise cannot change it (112.345-100 = 12.35 not 12.34)', async () => {
    const res = await json(await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-09' }))
    const electric = res.data.items.find((i: any) => i.itemType === 'ELECTRIC')
    expect(electric.quantity).toBe(12.35)
    expect(electric.amount).toBe(43_225) // 12.35 x 3500
    expect(res.data.warnings.join(' ')).toMatch(/2 chữ số thập phân/)
  })

  it('US-063: 4847.485 - 4551.404 = 296.081 kWh -> 296.08 x 3500 = 1,036,280', async () => {
    const res = await json(await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-04' }))
    expect(res.data.items.find((i: any) => i.itemType === 'ELECTRIC').amount).toBe(1_036_280)
  })

  it('US-063/064: missing readings produce explicit warnings instead of silent zero lines', async () => {
    const res = await json(await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-07' }))
    expect(res.data.warnings.join(' ')).toMatch(/điện/i)
    expect(res.data.warnings.join(' ')).toMatch(/nước/i)
    expect(res.data.items.some((i: any) => i.itemType === 'ELECTRIC')).toBe(false)
  })

  it('US-063: tariff effective after the period end is ignored', async () => {
    await prisma.utilityRate.create({ data: { houseId, type: 'ELECTRIC', price: 9999, effectiveFrom: new Date('2027-01-01') } })
    const res = await json(await api('/owner/preview', 'POST', { contractId: contractA, periodMonth: '2026-12' }))
    expect(res.data.items.find((i: any) => i.itemType === 'ELECTRIC').unitPrice).toBe(3500)
    await prisma.utilityRate.deleteMany({ where: { houseId, effectiveFrom: new Date('2027-01-01') } })
  })

  it('US-062: large VND amounts survive storage exactly (no single-precision FLOAT truncation)', async () => {
    const res = await json(await createDraft(contractBig, '2026-12'))
    // rent 123,456,789 + ROOM fee 100,000 + PERSON fee 1 x 20,000
    expect(res.data.totalAmount).toBe(123_456_789 + 120_000)
    const stored = await prisma.invoiceItem.findMany({ where: { invoiceId: res.data.id, itemType: 'RENT' } })
    expect(stored[0].amount.toString()).toBe('123456789')
  })

  it('US-065: a negative computed total is rejected, not silently clamped to 0', async () => {
    const preview = await json(await api('/owner/preview', 'POST', { contractId: contractNeg, periodMonth: '2026-12' }))
    expect(preview.data.items.reduce((s: number, i: any) => s + i.amount, 0)).toBe(preview.data.totalAmount)
    expect((await createDraft(contractNeg, '2026-12')).status).toBe(409)
  })

  it('US-061: only ACTIVE contracts can be invoiced', async () => {
    const ended = await prisma.contract.create({ data: { roomId: roomA, landlordId: landlord.id, tenantId: tenant.id, startDate: new Date('2025-01-01'), endDate: new Date('2025-12-31'), monthlyRent: 1, deposit: 0, status: 'ENDED' } })
    expect((await createDraft(ended.id, '2026-12')).status).toBe(409)
  })
})

describe('duplicate guard, lifecycle and immutability [US-061, US-066, US-067]', () => {
  it('US-061: concurrent creation for the same contract+period yields exactly one invoice', async () => {
    const [a, b] = await Promise.all([createDraft(contractA, '2026-11'), createDraft(contractA, '2026-11')])
    expect([a.status, b.status].sort()).toEqual([201, 409])
    const count = await prisma.invoice.count({ where: { contractId: contractA, periodMonth: '2026-11', status: { not: 'VOID' } } })
    expect(count).toBe(1)
  })

  it('US-066/067: issue is atomic, repeatable only once; ISSUED data is immutable even if sources change', async () => {
    const draft = await json(await createDraft(contractA, '2026-12'))
    const id = draft.data.id
    expect(draft.data.invoiceCode).toMatch(/^INV-202612-/)
    const total = draft.data.totalAmount

    expect((await api(`/owner/${id}/issue`, 'POST', undefined, outsider.token)).status).toBe(404)
    const [i1, i2] = await Promise.all([api(`/owner/${id}/issue`, 'POST'), api(`/owner/${id}/issue`, 'POST')])
    expect([i1.status, i2.status].sort()).toEqual([200, 409])

    // Change every upstream source after issuing.
    await prisma.room.update({ where: { id: roomA }, data: { monthlyRent: 9_999_999 } })
    await prisma.utilityRate.updateMany({ where: { houseId, type: 'ELECTRIC' }, data: { price: 99_999 } })
    await prisma.utilityReading.updateMany({ where: { meterId: electricMeterA, periodMonth: '2026-12' }, data: { currentIndex: 9_999, consumption: 9_899 } })
    const after = await prisma.invoice.findUniqueOrThrow({ where: { id }, include: { items: true } })
    expect(Number(after.totalAmount)).toBe(total)
    expect(Number(after.items.find((i) => i.itemType === 'RENT')?.amount)).toBe(3_000_000)
    expect(Number(after.items.find((i) => i.itemType === 'ELECTRIC')?.amount)).toBe(175_000)
    expect(JSON.parse(after.snapshot!).items.length).toBe(after.items.length)

    // No API path can mutate it.
    expect((await api(`/owner/${id}/items`, 'POST', { description: 'x', amount: 1 })).status).toBe(409)
    expect((await api(`/owner/${id}`, 'PATCH', { totalAmount: 1 })).status).toBe(404)
    expect((await api(`/owner/${id}`, 'DELETE')).status).toBe(404)
    await prisma.room.update({ where: { id: roomA }, data: { monthlyRent: 3_500_000 } })
    await prisma.utilityRate.updateMany({ where: { houseId, type: 'ELECTRIC' }, data: { price: 3500 } })
    await prisma.utilityReading.updateMany({ where: { meterId: electricMeterA, periodMonth: '2026-12' }, data: { currentIndex: 150, consumption: 50 } })
  })

  it('US-067: VOID needs a reason, records actor/time, refuses paid invoices, keeps the row, allows a corrected invoice', async () => {
    const inv = await prisma.invoice.findFirstOrThrow({ where: { contractId: contractA, periodMonth: '2026-12', status: 'ISSUED' } })
    expect((await api(`/owner/${inv.id}/void`, 'POST', { reason: '  ' })).status).toBe(400)
    expect((await api(`/owner/${inv.id}/void`, 'POST', { reason: 'x' }, outsider.token)).status).toBe(404)
    await prisma.invoice.update({ where: { id: inv.id }, data: { paidAmount: 10 } })
    expect((await api(`/owner/${inv.id}/void`, 'POST', { reason: 'Nhầm kỳ' })).status).toBe(409)
    await prisma.invoice.update({ where: { id: inv.id }, data: { paidAmount: 0 } })
    expect((await api(`/owner/${inv.id}/void`, 'POST', { reason: 'Nhầm kỳ' })).status).toBe(200)
    expect((await api(`/owner/${inv.id}/void`, 'POST', { reason: 'Lần 2' })).status).toBe(409)
    const row = await prisma.invoice.findUniqueOrThrow({ where: { id: inv.id }, include: { items: true } })
    expect(row.status).toBe('VOID')
    expect(row.voidedBy).toBe(landlord.id)
    expect(row.voidedAt).toBeTruthy()
    expect(row.items.length).toBeGreaterThan(0) // financial record retained
    expect((await createDraft(contractA, '2026-12')).status).toBe(201)
  })
})

describe('tenant privacy and share links [US-068, US-069]', () => {
  let issuedId: number
  it('US-068: tenant and occupant see ISSUED invoices only; stranger and landlord-as-stranger see nothing; DRAFT hidden', async () => {
    const draft = await json(await createDraft(contractBig, '2026-10'))
    const issued = await json(await api(`/owner/${draft.data.id}/issue`, 'POST'))
    issuedId = issued.data.id
    const ids = async (token: string) => (await json(await api('/tenant', 'GET', undefined, token))).data.map((i: any) => i.id)
    expect(await ids(tenant.token)).toContain(issuedId)
    expect(await ids(roommate.token)).not.toContain(issuedId) // occupant of contract A must not see contract B
    const shared = await json(await createDraft(contractA, '2026-03'))
    const sharedIssued = await json(await api(`/owner/${shared.data.id}/issue`, 'POST'))
    expect(await ids(tenant.token)).toContain(sharedIssued.data.id)
    expect(await ids(roommate.token)).toContain(sharedIssued.data.id) // co-occupant of contract A sees it
    expect(await ids(stranger.token)).toEqual([])
    expect(await ids(outsider.token)).toEqual([])
    const draftOnly = await json(await createDraft(contractA, '2026-06'))
    expect(await ids(tenant.token)).not.toContain(draftOnly.data.id)
  })

  it('US-068: tenant payload does not leak internal fields', async () => {
    const list = (await json(await api('/tenant', 'GET', undefined, tenant.token))).data
    const sample = list.find((i: any) => i.id === issuedId)
    for (const key of ['snapshot', 'voidedBy', 'voidReason']) expect(sample).not.toHaveProperty(key)
  })

  it('US-069: link is 256-bit, stored hashed, public view hides PII/internal ids, honours TTL, revoke and VOID', async () => {
    expect((await api(`/owner/${issuedId}/share`, 'POST', { ttlHours: 5000 })).status).toBe(400)
    const share = await json(await api(`/owner/${issuedId}/share`, 'POST', { ttlHours: 1 }))
    const token: string = share.data.token
    expect(token).toMatch(/^[0-9a-f]{64}$/)
    const stored = await prisma.invoiceShareToken.findFirstOrThrow({ where: { invoiceId: issuedId } })
    expect(stored.tokenHash).not.toBe(token)
    expect(stored.tokenHash).toMatch(/^[0-9a-f]{64}$/)

    const view = await json(await api(`/public/${token}`, 'GET', undefined, null))
    expect(Object.keys(view.data).sort()).toEqual(
      ['expiresAt', 'houseName', 'invoiceCode', 'issuedAt', 'items', 'paidAmount', 'periodMonth', 'remainingAmount', 'roomNumber', 'status', 'totalAmount'].sort(),
    )
    expect(JSON.stringify(view.data)).not.toContain(tenant.email)

    expect((await api(`/owner/${issuedId}/share`, 'POST', {}, outsider.token)).status).toBe(404)

    await prisma.invoiceShareToken.update({ where: { id: stored.id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect((await api(`/public/${token}`, 'GET', undefined, null)).status).toBe(404) // expired

    const fresh = (await json(await api(`/owner/${issuedId}/share`, 'POST', {}))).data.token
    expect((await api(`/public/${fresh}`, 'GET', undefined, null)).status).toBe(200)
    expect((await api(`/owner/${issuedId}/share`, 'DELETE', undefined, outsider.token)).status).toBe(404)
    expect((await api(`/owner/${issuedId}/share`, 'DELETE')).status).toBe(204)
    expect((await api(`/public/${fresh}`, 'GET', undefined, null)).status).toBe(404) // revoked
  })

  it('US-069: a DRAFT cannot be shared; voiding an invoice revokes its public links', async () => {
    const draft = await json(await createDraft(contractA, '2026-05'))
    expect((await api(`/owner/${draft.data.id}/share`, 'POST', {})).status).toBe(409)
    const issued = await json(await api(`/owner/${draft.data.id}/issue`, 'POST'))
    const token = (await json(await api(`/owner/${issued.data.id}/share`, 'POST', {}))).data.token
    expect((await api(`/owner/${issued.data.id}/void`, 'POST', { reason: 'Hủy thử' })).status).toBe(200)
    expect((await api(`/public/${token}`, 'GET', undefined, null)).status).toBe(404)
  })
})

describe('owner listing, filters, pagination and debt statistics [US-070]', () => {
  it('stats count only ISSUED/PAID receivables (not DRAFT or VOID) and ignore other landlords', async () => {
    const mine = await json(await api('/owner?periodMonth=2026-10'))
    // 2026-10 holds exactly one ISSUED invoice on contractBig: rent 123,456,789 + ROOM fee 100,000 + PERSON fee 20,000
    expect(mine.data.stats.totalBilled).toBe(123_576_789)
    expect(mine.data.stats.totalUnpaid).toBe(123_576_789)
    const all = await json(await api('/owner'))
    const draftTotal = all.data.items.filter((i: any) => i.status === 'DRAFT').reduce((s: number, i: any) => s + i.totalAmount, 0)
    expect(draftTotal).toBeGreaterThan(0)
    const issuedPaidTotal = all.data.items.filter((i: any) => ['ISSUED', 'PAID'].includes(i.status)).reduce((s: number, i: any) => s + i.totalAmount, 0)
    expect(all.data.stats.totalBilled).toBe(issuedPaidTotal)
    const other = await json(await api('/owner', 'GET', undefined, outsider.token))
    expect(other.data.items).toEqual([])
    expect(other.data.stats.totalBilled).toBe(0)
  })

  it('stats follow the active status filter', async () => {
    const voided = await json(await api('/owner?status=VOID'))
    expect(voided.data.items.every((i: any) => i.status === 'VOID')).toBe(true)
    expect(voided.data.stats.totalBilled).toBe(0)
  })

  it('filters by house and period; paginates; rejects malformed paging instead of a 500', async () => {
    const byHouse = await json(await api(`/owner?houseId=${houseId}`))
    expect(byHouse.data.items.length).toBeGreaterThan(1)
    const page1 = await json(await api('/owner?limit=1&page=1'))
    const page2 = await json(await api('/owner?limit=1&page=2'))
    expect(page1.data.items).toHaveLength(1)
    expect(page1.data.pagination.totalPages).toBeGreaterThan(1)
    expect(page2.data.items[0].id).not.toBe(page1.data.items[0].id)
    expect((await api('/owner?houseId=999999999')).status).toBe(200)
    expect((await api('/owner?page=abc')).status).toBe(400)
    expect((await api('/owner?status=BOGUS')).status).toBe(400)
  })
})
