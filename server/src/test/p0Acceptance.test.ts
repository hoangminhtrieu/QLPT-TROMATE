import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

// US-118: P0 acceptance flows over HTTP + MySQL — ownership, contract overlap, issue/pay invoice, sync.
const prefix = `p0-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let landlord: Acct
let intruder: Acct
let tenant: Acct
let houseId = 0
let roomId = 0
let syncRoomId = 0

async function createAccount(name: string, role: string) {
  const user = await prisma.user.create({
    data: { email: `${prefix}-${name}@example.test`, fullName: `User ${name}`, roles: role, passwordHash: 'fixture-unused', status: 'ACTIVE' },
  })
  return {
    ...user,
    token: jwt.sign({ id: user.id, email: user.email, roles: [role], tokenVersion: user.tokenVersion }, process.env.JWT_SECRET!),
  }
}

async function api(path: string, method = 'GET', body?: unknown, token: string | null = null) {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${base}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  const text = await res.text()
  let json: any = {}
  try { json = text ? JSON.parse(text) : {} } catch { json = {} }
  return { status: res.status, body: json }
}

describe('Sprint 12 — P0 acceptance flows [US-118]', () => {
  beforeAll(async () => {
    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address()
    base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`

    landlord = await createAccount('landlord', 'LANDLORD')
    intruder = await createAccount('intruder', 'LANDLORD')
    tenant = await createAccount('tenant', 'TENANT')

    const house = await prisma.house.create({
      data: { ownerId: landlord.id, name: `Nhà ${prefix}`, address: '9 P0 Street, Quận 7', bankCode: '970436', bankAccountNo: '0123456789' },
    })
    houseId = house.id
    roomId = (await prisma.room.create({ data: { houseId, roomNumber: 'A101', monthlyRent: 3000000, area: 25 } })).id
    syncRoomId = (await prisma.room.create({ data: { houseId, roomNumber: 'A102', monthlyRent: 3500000, area: 28 } })).id
    await prisma.roomPhoto.create({
      data: { roomId: syncRoomId, contentType: 'image/png', content: Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), position: 1 },
    })
  })

  afterAll(async () => {
    const ids = [landlord.id, intruder.id, tenant.id]
    await prisma.payment.deleteMany({ where: { invoice: { contract: { landlordId: landlord.id } } } })
    await prisma.invoice.updateMany({ where: { contract: { landlordId: landlord.id } }, data: { replacesInvoiceId: null } })
    await prisma.invoice.deleteMany({ where: { contract: { landlordId: landlord.id } } })
    await prisma.post.deleteMany({ where: { authorId: { in: ids } } })
    await prisma.contract.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.roomPhoto.deleteMany({ where: { room: { houseId } } })
    await prisma.room.deleteMany({ where: { houseId } })
    await prisma.house.deleteMany({ where: { id: houseId } })
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('P0-1 ownership + contract overlap: intruder cannot draft; overlapping activation is rejected', async () => {
    const draftBody = { roomId, tenantEmail: tenant.email, startDate: '2026-01-01', endDate: '2027-06-30', monthlyRent: 3000000, deposit: 3000000 }

    const foreign = await api('/api/v1/contracts/owner', 'POST', draftBody, intruder.token)
    expect(foreign.status).toBe(404)

    const first = await api('/api/v1/contracts/owner', 'POST', draftBody, landlord.token)
    expect(first.status).toBe(201)
    const activate1 = await api(`/api/v1/contracts/owner/${first.body.data.id}/activate`, 'POST', {}, landlord.token)
    expect(activate1.status).toBe(204)

    // Foreign landlord cannot act on someone else's contract
    const foreignActivate = await api(`/api/v1/contracts/owner/${first.body.data.id}/end`, 'POST', { endedOn: '2026-12-01', reason: 'x', confirmedBy: 'y' }, intruder.token)
    expect(foreignActivate.status).toBe(404)

    // Overlapping second contract on the same room cannot be activated
    const second = await api('/api/v1/contracts/owner', 'POST', { ...draftBody, startDate: '2026-06-01', endDate: '2027-01-31' }, landlord.token)
    expect(second.status).toBe(201)
    const activate2 = await api(`/api/v1/contracts/owner/${second.body.data.id}/activate`, 'POST', {}, landlord.token)
    expect(activate2.status).toBe(409)
  })

  it('P0-2 issue & pay invoice: no duplicate period, issue makes it immutable, full payment sets PAID, tenant privacy holds', async () => {
    const contract = await prisma.contract.findFirst({ where: { roomId, status: 'ACTIVE' } })
    expect(contract).not.toBeNull()

    const created = await api('/api/v1/invoices/owner', 'POST', { contractId: contract!.id, periodMonth: '2026-12' }, landlord.token)
    expect(created.status).toBe(201)
    const invoiceId = created.body.data.id
    expect(created.body.data.status).toBe('DRAFT')

    const dup = await api('/api/v1/invoices/owner', 'POST', { contractId: contract!.id, periodMonth: '2026-12' }, landlord.token)
    expect(dup.status).toBe(409)

    const foreignIssue = await api(`/api/v1/invoices/owner/${invoiceId}/issue`, 'POST', {}, intruder.token)
    expect([403, 404]).toContain(foreignIssue.status)

    const issued = await api(`/api/v1/invoices/owner/${invoiceId}/issue`, 'POST', {}, landlord.token)
    expect(issued.status).toBe(200)
    expect(issued.body.data.status).toBe('ISSUED')

    // Immutable: cannot add items after ISSUED
    const edit = await api(`/api/v1/invoices/owner/${invoiceId}/items`, 'POST', { description: 'Phụ phí', amount: 1000 }, landlord.token)
    expect(edit.status).toBeGreaterThanOrEqual(400)

    // Tenant cannot confirm payments; landlord records full payment -> PAID
    const total = Number(issued.body.data.totalAmount)
    expect(total).toBeGreaterThan(0)
    const tenantRecord = await api(`/api/v1/payments/owner/invoices/${invoiceId}/record`, 'POST', { amount: total }, tenant.token)
    expect(tenantRecord.status).toBe(403)
    const paid = await api(`/api/v1/payments/owner/invoices/${invoiceId}/record`, 'POST', { amount: total, paymentMethod: 'CASH' }, landlord.token)
    expect(paid.status).toBe(201)
    const after = await prisma.invoice.findUnique({ where: { id: invoiceId } })
    expect(after?.status).toBe('PAID')
    expect(Number(after?.paidAmount)).toBe(total)

    // Over-payment is rejected
    const over = await api(`/api/v1/payments/owner/invoices/${invoiceId}/record`, 'POST', { amount: 1000 }, landlord.token)
    expect(over.status).toBeGreaterThanOrEqual(400)
  })

  it('P0-3 sync: occupied room cannot be published, AVAILABLE complete room publishes once and is visible publicly', async () => {
    const occupied = await api(`/api/v1/sync/rooms/${roomId}/publish`, 'POST', {}, landlord.token)
    expect(occupied.status).toBe(400)

    const foreign = await api(`/api/v1/sync/rooms/${syncRoomId}/publish`, 'POST', {}, intruder.token)
    expect(foreign.status).toBe(403)

    const published = await api(`/api/v1/sync/rooms/${syncRoomId}/publish`, 'POST', { title: `Tin P0 ${prefix}` }, landlord.token)
    expect(published.status).toBe(201)
    const again = await api(`/api/v1/sync/rooms/${syncRoomId}/publish`, 'POST', {}, landlord.token)
    expect(again.status).toBe(409)

    const feed = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}`)
    expect(feed.body.data.items.some((p: any) => p.id === published.body.data.post.id)).toBe(true)
  })
})
