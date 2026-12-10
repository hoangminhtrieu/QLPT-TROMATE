import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'
import { buildVietQrPayload, crc16CcittFalse } from '../utils/vietqr.js'

const run = `pay-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof account>>
let landlord: Acct
let outsider: Acct
let tenant: Acct
let stranger: Acct
let collab: Acct
let houseId: number
let noBankHouseId: number
let invoiceId: number
let noBankInvoiceId: number
let draftInvoiceId: number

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
  return fetch(`${base}/api/v1/payments${path}`, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const json = async (res: Response) => (await res.json()) as any

beforeAll(async () => {
  process.env.JWT_SECRET ??= 'isolated-payment-fixture'
  ;[landlord, outsider, tenant, stranger, collab] = await Promise.all([
    account('owner', 'LANDLORD'),
    account('outsider', 'LANDLORD'),
    account('tenant', 'TENANT'),
    account('stranger', 'TENANT'),
    account('collab', 'COLLABORATOR'),
  ])

  const house = await prisma.house.create({
    data: { ownerId: landlord.id, name: `${run}-House`, address: '123 Pay St', bankCode: '970436', bankAccountNo: '0123456789' },
  })
  houseId = house.id
  const noBank = await prisma.house.create({
    data: { ownerId: landlord.id, name: `${run}-NoBank`, address: '456 NoBank St' },
  })
  noBankHouseId = noBank.id

  const room1 = await prisma.room.create({ data: { houseId, roomNumber: 'P101', monthlyRent: 3_000_000 } })
  const room2 = await prisma.room.create({ data: { houseId: noBankHouseId, roomNumber: 'P201', monthlyRent: 2_000_000 } })

  const c1 = await prisma.contract.create({
    data: { roomId: room1.id, landlordId: landlord.id, tenantId: tenant.id, startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31'), monthlyRent: 3_000_000, deposit: 0, status: 'ACTIVE' },
  })
  const c2 = await prisma.contract.create({
    data: { roomId: room2.id, landlordId: landlord.id, tenantId: tenant.id, startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31'), monthlyRent: 2_000_000, deposit: 0, status: 'ACTIVE' },
  })

  const inv1 = await prisma.invoice.create({
    data: {
      invoiceCode: `INV-${run.toUpperCase()}-1`,
      contractId: c1.id,
      periodMonth: '2026-12',
      periodStart: new Date('2026-12-01'),
      periodEnd: new Date('2026-12-31'),
      totalAmount: 3_500_000,
      paidAmount: 0,
      status: 'ISSUED',
      issuedAt: new Date(),
    },
  })
  invoiceId = inv1.id

  const inv2 = await prisma.invoice.create({
    data: {
      invoiceCode: `INV-${run.toUpperCase()}-2`,
      contractId: c2.id,
      periodMonth: '2026-12',
      periodStart: new Date('2026-12-01'),
      periodEnd: new Date('2026-12-31'),
      totalAmount: 2_000_000,
      paidAmount: 0,
      status: 'ISSUED',
      issuedAt: new Date(),
    },
  })
  noBankInvoiceId = inv2.id

  const draft = await prisma.invoice.create({
    data: {
      invoiceCode: `INV-${run.toUpperCase()}-D`,
      contractId: c1.id,
      periodMonth: '2026-11',
      periodStart: new Date('2026-11-01'),
      periodEnd: new Date('2026-11-30'),
      totalAmount: 3_500_000,
      paidAmount: 0,
      status: 'DRAFT',
    },
  })
  draftInvoiceId = draft.id

  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  base = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())))
  if (landlord) {
    await prisma.paymentReminderLog.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.paymentReminderSetting.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.auditLog.deleteMany({ where: { userId: landlord.id } })
    await prisma.invoice.updateMany({ where: { contract: { landlordId: landlord.id } }, data: { replacesInvoiceId: null } })
    await prisma.invoice.deleteMany({ where: { contract: { landlordId: landlord.id } } })
    await prisma.contract.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.house.deleteMany({ where: { ownerId: landlord.id } })
  }
  await prisma.user.deleteMany({ where: { email: { startsWith: run } } })
  await prisma.$disconnect()
})

describe('Sprint 08 — VietQR generation & validation [US-071]', () => {
  it('builds a valid EMVCo NAPAS 247 payload with CRC-16 and rejects invalid bank data', () => {
    const qr = buildVietQrPayload({ bankCode: '970436', bankAccountNo: '0123456789', amount: 3500000, reference: 'INV-202612-01' })
    expect(qr.payload).toContain('A000000727')
    expect(qr.payload).toContain('970436')
    expect(qr.payload).toContain('0123456789')
    expect(qr.payload).toContain('54073500000')
    expect(qr.payload).toContain('INV-202612-01')
    expect(qr.payload.slice(-4)).toBe(crc16CcittFalse(qr.payload.slice(0, -4)))
    expect(() => buildVietQrPayload({ bankCode: '123', bankAccountNo: '0123456789', amount: 1000, reference: 'X' })).toThrow()
    expect(() => buildVietQrPayload({ bankCode: '970436', bankAccountNo: '0123456789', amount: 0, reference: 'X' })).toThrow()
  })

  it('returns VietQR for tenant and landlord without auto-marking PAID; rejects missing bank config, DRAFT, and unauthorized users', async () => {
    const res = await api(`/invoices/${invoiceId}/vietqr`, 'GET', undefined, tenant.token)
    expect(res.status).toBe(200)
    const body = (await json(res)).data
    expect(body.bankCode).toBe('970436')
    expect(body.bankAccountNo).toBe('0123456789')
    expect(body.amount).toBe(3_500_000)
    expect(body.reference).toBe(`INV-${run.toUpperCase()}-1`)
    expect(body.qrPayload).toContain('A000000727')

    // Generating VietQR MUST NOT change invoice status or create confirmed payments
    const invAfter = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } })
    expect(invAfter.status).toBe('ISSUED')
    expect(Number(invAfter.paidAmount)).toBe(0)

    // Missing bank account -> 409 BANK_ACCOUNT_NOT_CONFIGURED
    const noBankRes = await api(`/invoices/${noBankInvoiceId}/vietqr`, 'GET', undefined, tenant.token)
    expect(noBankRes.status).toBe(409)
    expect((await json(noBankRes)).error.code).toBe('BANK_ACCOUNT_NOT_CONFIGURED')

    // DRAFT invoice -> 409
    expect((await api(`/invoices/${draftInvoiceId}/vietqr`, 'GET', undefined, landlord.token)).status).toBe(409)

    // Stranger / outsider / collaborator blocked
    expect((await api(`/invoices/${invoiceId}/vietqr`, 'GET', undefined, stranger.token)).status).toBe(404)
    expect((await api(`/invoices/${invoiceId}/vietqr`, 'GET', undefined, outsider.token)).status).toBe(404)
    expect((await api(`/invoices/${invoiceId}/vietqr`, 'GET', undefined, collab.token)).status).toBe(403)
  })
})

describe('Sprint 08 — Tenant report, Owner confirm, Partial payment, Reversal & Reconciliation [US-073..US-077]', () => {
  let pendingPaymentId: number
  let secondPaymentId: number

  it('US-073: tenant report creates PENDING_VERIFICATION only, rejects overpayment and duplicate bankReference', async () => {
    // Overpayment rejected
    const over = await api(`/tenant/invoices/${invoiceId}/report`, 'POST', { amount: 4_000_000, bankReference: 'FT-OVER' }, tenant.token)
    expect(over.status).toBe(409)
    expect((await json(over)).error.code).toBe('OVERPAYMENT_NOT_ALLOWED')

    // Stranger blocked
    expect((await api(`/tenant/invoices/${invoiceId}/report`, 'POST', { amount: 1_500_000 }, stranger.token)).status).toBe(404)

    // Valid partial transfer report (1,500,000 / 3,500,000)
    const ok = await api(`/tenant/invoices/${invoiceId}/report`, 'POST', { amount: 1_500_000, bankReference: 'FT-202612-001', note: 'Chuyen dot 1' }, tenant.token)
    expect(ok.status).toBe(201)
    const p = (await json(ok)).data
    pendingPaymentId = p.id
    expect(p.status).toBe('PENDING_VERIFICATION')
    expect(p.confirmed).toBe(false)
    expect(p.confirmedBy).toBeNull()

    // Invoice MUST still be ISSUED with paidAmount = 0
    const inv = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } })
    expect(inv.status).toBe('ISSUED')
    expect(Number(inv.paidAmount)).toBe(0)

    // Duplicate bankReference rejected
    const dup = await api(`/tenant/invoices/${invoiceId}/report`, 'POST', { amount: 500_000, bankReference: 'FT-202612-001' }, tenant.token)
    expect(dup.status).toBe(409)
    expect((await json(dup)).error.code).toBe('DUPLICATE_BANK_REFERENCE')
  })

  it('US-074 & US-075: landlord confirms partial payment -> PARTIALLY_PAID; concurrent double-confirm succeeds only once', async () => {
    // Tenant & outsider cannot confirm
    expect((await api(`/owner/${pendingPaymentId}/confirm`, 'POST', {}, tenant.token)).status).toBe(403)
    expect((await api(`/owner/${pendingPaymentId}/confirm`, 'POST', {}, outsider.token)).status).toBe(404)

    // Concurrent double-confirm -> exactly one 200 and one 409
    const [r1, r2] = await Promise.all([
      api(`/owner/${pendingPaymentId}/confirm`, 'POST', {}),
      api(`/owner/${pendingPaymentId}/confirm`, 'POST', {}),
    ])
    expect([r1.status, r2.status].sort()).toEqual([200, 409])
    const winner = r1.status === 200 ? await json(r1) : await json(r2)
    expect(winner.data.payment.status).toBe('CONFIRMED')
    expect(winner.data.payment.confirmedBy).toBe(landlord.id)
    expect(winner.data.invoice.status).toBe('PARTIALLY_PAID')
    expect(winner.data.invoice.paidAmount).toBe(1_500_000)
    expect(winner.data.invoice.remainingAmount).toBe(2_000_000)

    // VietQR now reflects the exact remaining 2,000,000 VND
    const qrRes = await json(await api(`/invoices/${invoiceId}/vietqr`, 'GET', undefined, tenant.token))
    expect(qrRes.data.amount).toBe(2_000_000)
    expect(qrRes.data.remainingAmount).toBe(2_000_000)
  })

  it('US-075: second payment settles remaining balance -> PAID; overpayment beyond remaining rejected', async () => {
    const over = await api(`/owner/invoices/${invoiceId}/record`, 'POST', { amount: 2_000_001, paymentMethod: 'BANK_TRANSFER' })
    expect(over.status).toBe(409)
    expect((await json(over)).error.code).toBe('OVERPAYMENT_NOT_ALLOWED')

    const settle = await api(`/owner/invoices/${invoiceId}/record`, 'POST', { amount: 2_000_000, paymentMethod: 'BANK_TRANSFER', bankReference: 'FT-202612-002' })
    expect(settle.status).toBe(201)
    const body = (await json(settle)).data
    secondPaymentId = body.payment.id
    expect(body.invoice.status).toBe('PAID')
    expect(body.invoice.paidAmount).toBe(3_500_000)
    expect(body.invoice.remainingAmount).toBe(0)

    // Already PAID invoice rejects new VietQR
    expect((await api(`/invoices/${invoiceId}/vietqr`, 'GET', undefined, tenant.token)).status).toBe(409)
  })

  it('US-076: reversal requires reason, logs audit trail, recalculates paidAmount & status back to PARTIALLY_PAID', async () => {
    expect((await api(`/owner/${secondPaymentId}/reverse`, 'POST', { reason: '  ' })).status).toBe(400)
    expect((await api(`/owner/${secondPaymentId}/reverse`, 'POST', { reason: 'x' }, outsider.token)).status).toBe(404)

    const rev = await api(`/owner/${secondPaymentId}/reverse`, 'POST', { reason: 'Nhap nham giao dich khac' })
    expect(rev.status).toBe(200)
    const body = (await json(rev)).data
    expect(body.payment.status).toBe('REVERSED')
    expect(body.payment.confirmed).toBe(false)
    expect(body.payment.reversedBy).toBe(landlord.id)
    expect(body.invoice.status).toBe('PARTIALLY_PAID')
    expect(body.invoice.paidAmount).toBe(1_500_000)
    expect(body.invoice.remainingAmount).toBe(2_000_000)

    // Cannot reverse twice
    expect((await api(`/owner/${secondPaymentId}/reverse`, 'POST', { reason: 'Lan 2' })).status).toBe(409)

    const logs = await prisma.auditLog.findMany({ where: { resource: 'payment', resourceId: secondPaymentId, action: 'PAYMENT_REVERSED' } })
    expect(logs).toHaveLength(1)
  })

  it('US-077: owner reconciliation list filters unreconciled (PENDING_VERIFICATION) transactions and respects ownership', async () => {
    // Submit another pending report so unreconciled list has 1 row
    const rep = await api(`/tenant/invoices/${invoiceId}/report`, 'POST', { amount: 500_000, bankReference: 'FT-202612-PEND' }, tenant.token)
    expect(rep.status).toBe(201)

    const unrec = await json(await api('/owner?unreconciled=true'))
    expect(unrec.data.items.every((p: any) => p.status === 'PENDING_VERIFICATION')).toBe(true)
    expect(unrec.data.items.some((p: any) => p.bankReference === 'FT-202612-PEND')).toBe(true)
    expect(unrec.data.pendingCount).toBeGreaterThanOrEqual(1)

    const other = await json(await api('/owner', 'GET', undefined, outsider.token))
    expect(other.data.items).toEqual([])
  })
})

describe('Sprint 08 — Reminders & Revenue/Debt Report [US-079, US-080]', () => {
  it('US-079: reminder toggle, minAmount threshold, and duplicate-send prevention', async () => {
    // Disabled by default -> 409
    expect((await api('/owner/reminders/run', 'POST', {})).status).toBe(409)

    // Enable with minAmount = 1,000,000
    const saved = await json(await api('/owner/reminders/settings', 'PUT', { enabled: true, daysBeforeDue: 5, minAmount: 1_000_000 }))
    expect(saved.data.enabled).toBe(true)
    expect(saved.data.minAmount).toBe(1_000_000)

    // First run sends reminders for both unpaid invoices (invoiceId remaining 2,000,000 & noBankInvoiceId remaining 2,000,000)
    const run1 = await json(await api('/owner/reminders/run', 'POST', { periodMonth: '2026-12' }))
    expect(run1.data.sent).toBe(2)
    expect(run1.data.skippedDuplicates).toBe(0)

    // Second run for same period skips both as duplicates (no double send)
    const run2 = await json(await api('/owner/reminders/run', 'POST', { periodMonth: '2026-12' }))
    expect(run2.data.sent).toBe(0)
    expect(run2.data.skippedDuplicates).toBe(2)
  })

  it('US-080: revenue & debt report counts only valid CONFIRMED payments (excludes PENDING/REVERSED) and filters by house', async () => {
    // Across both houses: totalBilled = 3,500,000 + 2,000,000 = 5,500,000; confirmed paid = 1,500,000 (excludes 2,000,000 REVERSED & 500,000 PENDING); unpaid = 4,000,000
    const all = await json(await api('/owner/report'))
    expect(all.data.totalCollected).toBe(1_500_000)
    expect(all.data.totalBilled).toBe(5_500_000)
    expect(all.data.totalPaid).toBe(1_500_000)
    expect(all.data.totalUnpaid).toBe(4_000_000)
    expect(all.data.byHouse).toHaveLength(2)

    const byOne = await json(await api(`/owner/report?houseId=${houseId}`))
    expect(byOne.data.totalCollected).toBe(1_500_000)
    expect(byOne.data.totalBilled).toBe(3_500_000)
    expect(byOne.data.totalUnpaid).toBe(2_000_000)

    const other = await json(await api('/owner/report', 'GET', undefined, outsider.token))
    expect(other.data.totalCollected).toBe(0)
    expect(other.data.byHouse).toEqual([])
  })
})
