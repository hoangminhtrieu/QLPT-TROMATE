import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

// Release gate: one continuous business chain over real HTTP + MySQL, across LANDLORD / TENANT / SEEKER / CTV / ADMIN.
// Two separate rooms are used so the contract (room A) and the public listing (room B) never contradict each other.
const prefix = `chain-${randomUUID().slice(0, 8)}`
const PASSWORD = 'Passw0rd!chain'
let server: Server
let base: string

const PNG = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  Buffer.from('0000000d49484452', 'hex'),
  Buffer.alloc(13),
  Buffer.alloc(4),
])

async function http(path: string, method = 'GET', body?: unknown, token?: string, raw?: { data: Buffer; type: string }) {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  let payload: string | Uint8Array | undefined
  if (raw) {
    headers['Content-Type'] = raw.type
    payload = new Uint8Array(raw.data)
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const res = await fetch(`${base}${path}`, { method, headers, body: payload })
  const text = await res.text()
  let json: any = {}
  try { json = text ? JSON.parse(text) : {} } catch { json = { raw: text } }
  return { status: res.status, body: json, text }
}

const listOf = (b: any) => (Array.isArray(b?.data) ? b.data : b?.data?.items ?? b?.data?.payments ?? [])

describe('Release gate — full business chain across all roles', () => {
  const t: Record<string, any> = {}

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'release-chain-secret'
    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address()
    base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`
  })

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } })
    const ids = users.map((u) => u.id)
    await prisma.chatReport.deleteMany({ where: { reporterId: { in: ids } } })
    await prisma.userBlock.deleteMany({ where: { blockerId: { in: ids } } })
    await prisma.conversation.deleteMany({ where: { OR: [{ seekerId: { in: ids } }, { ownerId: { in: ids } }] } })
    await prisma.notification.deleteMany({ where: { userId: { in: ids } } })
    await prisma.postReport.deleteMany({ where: { post: { authorId: { in: ids } } } })
    await prisma.referralLead.deleteMany({ where: { landlordId: { in: ids } } })
    await prisma.post.deleteMany({ where: { authorId: { in: ids } } })
    await prisma.payment.deleteMany({ where: { invoice: { contract: { landlordId: { in: ids } } } } })
    await prisma.invoice.updateMany({ where: { contract: { landlordId: { in: ids } } }, data: { replacesInvoiceId: null } })
    await prisma.invoice.deleteMany({ where: { contract: { landlordId: { in: ids } } } })
    await prisma.utilityReading.deleteMany({ where: { meter: { house: { ownerId: { in: ids } } } } })
    await prisma.utilityMeter.deleteMany({ where: { house: { ownerId: { in: ids } } } })
    await prisma.maintenanceRequest.deleteMany({ where: { contract: { landlordId: { in: ids } } } })
    await prisma.contract.deleteMany({ where: { landlordId: { in: ids } } })
    await prisma.houseCollaborator.deleteMany({ where: { house: { ownerId: { in: ids } } } })
    await prisma.roomPhoto.deleteMany({ where: { room: { house: { ownerId: { in: ids } } } } })
    await prisma.room.deleteMany({ where: { house: { ownerId: { in: ids } } } })
    await prisma.utilityRate.deleteMany({ where: { house: { ownerId: { in: ids } } } })
    await prisma.house.deleteMany({ where: { ownerId: { in: ids } } })
    await prisma.session.deleteMany({ where: { userId: { in: ids } } })
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('1. sign-up of LANDLORD, TENANT, SEEKER and CTV; ADMIN can only be provisioned out-of-band', async () => {
    for (const [key, role] of [['landlord', 'LANDLORD'], ['tenant', 'TENANT'], ['seeker', 'SEEKER'], ['ctv', 'COLLABORATOR']] as const) {
      const r = await http('/api/v1/auth/register', 'POST', { email: `${prefix}-${key}@example.test`, password: PASSWORD, fullName: `Chain ${key}`, roles: [role] })
      expect(r.status).toBe(201)
      t[key] = { id: r.body.data.user.id, email: `${prefix}-${key}@example.test`, token: r.body.data.token }
    }
    const adminUser = await prisma.user.create({ data: { email: `${prefix}-admin@example.test`, fullName: 'Chain admin', roles: 'ADMIN', passwordHash: await bcrypt.hash(PASSWORD, 4) } })
    t.admin = { id: adminUser.id, token: jwt.sign({ id: adminUser.id, email: adminUser.email, roles: ['ADMIN'], tokenVersion: 0 }, process.env.JWT_SECRET!) }
    expect(t.landlord.token && t.tenant.token && t.seeker.token && t.ctv.token).toBeTruthy()
  }, 60000)

  it('2. landlord creates a house with coordinates + bank account, two rooms (A to rent, B to advertise) and an electricity tariff', async () => {
    const house = await http('/api/v1/houses', 'POST', { name: `Khu ${prefix}`, address: '12 Nguyễn Hữu Thọ, Quận 7, TP.HCM', latitude: 10.7340, longitude: 106.7218 }, t.landlord.token)
    expect(house.status).toBe(201)
    t.houseId = house.body.data.id
    await prisma.house.update({ where: { id: t.houseId }, data: { bankCode: '970436', bankAccountNo: '0123456789' } })

    const a = await http(`/api/v1/houses/${t.houseId}/rooms`, 'POST', { roomNumber: 'A101', monthlyRent: 3000000, area: 25 }, t.landlord.token)
    const b = await http(`/api/v1/houses/${t.houseId}/rooms`, 'POST', { roomNumber: 'B201', monthlyRent: 4200000, area: 30 }, t.landlord.token)
    expect(a.status).toBe(201)
    expect(b.status).toBe(201)
    t.roomA = a.body.data.id
    t.roomB = b.body.data.id

    const photo = await http(`/api/v1/houses/${t.houseId}/rooms/${t.roomB}/photos`, 'POST', undefined, t.landlord.token, { data: PNG, type: 'image/png' })
    expect(photo.status).toBe(201)

    const rate = await http(`/api/v1/houses/${t.houseId}/utility-rates/electric`, 'POST', { price: '3500', effectiveFrom: '2026-01-01' }, t.landlord.token)
    expect([200, 201]).toContain(rate.status)

    // A stranger landlord-role user cannot see this house
    const foreign = await http(`/api/v1/houses/${t.houseId}/rooms`, 'GET', undefined, t.seeker.token)
    expect([401, 403, 404]).toContain(foreign.status)
  }, 60000)

  it('3. contract on room A is created and activated; room A becomes OCCUPIED', async () => {
    const draft = await http('/api/v1/contracts/owner', 'POST', { roomId: t.roomA, tenantEmail: t.tenant.email, startDate: '2026-01-01', endDate: '2027-06-30', monthlyRent: 3000000, deposit: 3000000 }, t.landlord.token)
    expect(draft.status).toBe(201)
    t.contractId = draft.body.data.id
    const act = await http(`/api/v1/contracts/owner/${t.contractId}/activate`, 'POST', {}, t.landlord.token)
    expect(act.status).toBe(204)
    expect((await prisma.room.findUnique({ where: { id: t.roomA } }))?.status).toBe('OCCUPIED')
  })

  it('4. electricity meter + reading, then invoice is created, issued and has rent + electric lines', async () => {
    const meter = await http('/api/v1/utilities/meters', 'POST', { roomId: t.roomA, type: 'ELECTRIC', meterCode: `E-${prefix}`, startedAt: '2026-01-01' }, t.landlord.token)
    expect(meter.status).toBe(201)
    const reading = await http('/api/v1/utilities/readings', 'POST', { meterId: meter.body.data.id, periodMonth: '2026-12', previousIndex: 100, currentIndex: 150 }, t.landlord.token)
    expect(reading.status).toBe(201)

    const inv = await http('/api/v1/invoices/owner', 'POST', { contractId: t.contractId, periodMonth: '2026-12' }, t.landlord.token)
    expect(inv.status).toBe(201)
    t.invoiceId = inv.body.data.id
    const issued = await http(`/api/v1/invoices/owner/${t.invoiceId}/issue`, 'POST', {}, t.landlord.token)
    expect(issued.status).toBe(200)
    t.total = Number(issued.body.data.totalAmount)
    // 3,000,000 rent + 50 kWh x 3,500 = 3,175,000
    expect(t.total).toBe(3175000)
    const dbItems = await prisma.invoiceItem.findMany({ where: { invoiceId: t.invoiceId } })
    expect(dbItems.map((i) => i.itemType)).toEqual(expect.arrayContaining(['RENT', 'ELECTRIC']))
    // the tenant sees the issued invoice; the seeker does not
    const mine = await http('/api/v1/invoices/tenant', 'GET', undefined, t.tenant.token)
    expect(JSON.stringify(mine.body)).toContain(String(t.invoiceId))
    const seekerView = await http('/api/v1/invoices/tenant', 'GET', undefined, t.seeker.token)
    expect(JSON.stringify(seekerView.body)).not.toContain(`"id":${t.invoiceId}`)
    expect(seekerView.text).not.toContain('invoiceCode')
  })

  it('5. VietQR is generated but never marks PAID; tenant reports transfer; landlord confirms -> PAID', async () => {
    const qr = await http(`/api/v1/payments/invoices/${t.invoiceId}/vietqr`, 'GET', undefined, t.tenant.token)
    expect(qr.status).toBe(200)
    expect(qr.body.data.qrPayload).toMatch(/^0002/)
    expect((await prisma.invoice.findUnique({ where: { id: t.invoiceId } }))?.status).toBe('ISSUED')

    const report = await http(`/api/v1/payments/tenant/invoices/${t.invoiceId}/report`, 'POST', { amount: t.total, bankReference: `FT-${prefix}` }, t.tenant.token)
    expect(report.status).toBe(201)
    expect((await prisma.invoice.findUnique({ where: { id: t.invoiceId } }))?.status).toBe('ISSUED') // still not paid

    const queue = await http('/api/v1/payments/owner?unreconciled=true', 'GET', undefined, t.landlord.token)
    expect(queue.status).toBe(200)
    const pending = listOf(queue.body).find((p: any) => p.status === 'PENDING_VERIFICATION')
    expect(pending).toBeDefined()
    const confirm = await http(`/api/v1/payments/owner/${pending.id}/confirm`, 'POST', {}, t.tenant.token)
    expect(confirm.status).toBe(403) // a tenant can never confirm
    const ok = await http(`/api/v1/payments/owner/${pending.id}/confirm`, 'POST', {}, t.landlord.token)
    expect(ok.status).toBe(200)
    const inv = await prisma.invoice.findUnique({ where: { id: t.invoiceId } })
    expect(inv?.status).toBe('PAID')
    expect(Number(inv?.paidAmount)).toBe(t.total)
  })

  it('6. room B is published with one click; the SEEKER finds it by text and by map radius and the public payload leaks no private data', async () => {
    const preview = await http(`/api/v1/sync/rooms/${t.roomB}/preview`, 'GET', undefined, t.landlord.token)
    expect(preview.status).toBe(200)
    expect(preview.body.data.canPublish).toBe(true)
    const pub = await http(`/api/v1/sync/rooms/${t.roomB}/publish`, 'POST', { title: `Phòng B201 ${prefix}` }, t.landlord.token)
    expect(pub.status).toBe(201)
    t.postId = pub.body.data.post.id
    // room A (occupied, with a contract) cannot be advertised
    expect((await http(`/api/v1/sync/rooms/${t.roomA}/publish`, 'POST', {}, t.landlord.token)).status).toBe(400)

    const found = await http(`/api/v1/posts?q=${encodeURIComponent(prefix)}`)
    expect(found.body.data.items.some((p: any) => p.id === t.postId)).toBe(true)
    const near = await http(`/api/v1/posts?lat=10.7340&lng=106.7218&radiusKm=3&q=${encodeURIComponent(prefix)}`)
    const hit = near.body.data.items.find((p: any) => p.id === t.postId)
    expect(hit).toBeDefined()
    expect(hit.isLocationBlurred).toBe(true)

    const detail = await http(`/api/v1/posts/${t.postId}`)
    expect(detail.status).toBe(200)
    for (const secret of [t.landlord.email, 'passwordHash', 'bankAccountNo', 'tokenVersion', 'phone']) {
      expect(detail.text).not.toContain(secret)
    }
  })

  it('7. the SEEKER chats with the landlord: unread counts, read receipts, and strangers cannot read', async () => {
    const conv = await http('/api/v1/chat/conversations', 'POST', { postId: t.postId }, t.seeker.token)
    expect(conv.status).toBe(201)
    t.convId = conv.body.data.id
    const msg = await http(`/api/v1/chat/conversations/${t.convId}/messages`, 'POST', { content: 'Phòng B201 còn trống không ạ?' }, t.seeker.token)
    expect(msg.status).toBe(201)
    const inbox = await http('/api/v1/chat/conversations', 'GET', undefined, t.landlord.token)
    expect(inbox.body.data.items.find((c: any) => c.id === t.convId).unreadCount).toBe(1)
    expect((await http(`/api/v1/chat/conversations/${t.convId}/messages`, 'GET', undefined, t.tenant.token)).status).toBe(403)
    await http(`/api/v1/chat/conversations/${t.convId}/read`, 'POST', {}, t.landlord.token)
    const after = await http('/api/v1/chat/conversations', 'GET', undefined, t.landlord.token)
    expect(after.body.data.items.find((c: any) => c.id === t.convId).unreadCount).toBe(0)
  })

  it('8. the CTV only gets ACTIVE-partnership public rooms (room B, not occupied room A) and never reaches finance', async () => {
    expect(((await http('/api/v1/partnerships/pool', 'GET', undefined, t.ctv.token)).body.data.items)).toHaveLength(0)
    const invite = await http('/api/v1/partnerships/invite', 'POST', { houseId: t.houseId, email: t.ctv.email }, t.landlord.token)
    expect(invite.status).toBe(201)
    const accept = await http(`/api/v1/partnerships/${invite.body.data.id}/accept`, 'POST', {}, t.ctv.token)
    expect(accept.status).toBe(200)
    const pool = (await http('/api/v1/partnerships/pool', 'GET', undefined, t.ctv.token)).body.data.items
    expect(pool.map((r: any) => r.roomNumber)).toEqual(['B201'])
    for (const path of ['/api/v1/invoices/owner', '/api/v1/contracts/owner', '/api/v1/payments/owner']) {
      expect((await http(path, 'GET', undefined, t.ctv.token)).status).toBe(403)
    }
    const rooms = (await http('/api/v1/collaborator/rooms', 'GET', undefined, t.ctv.token)).body.data
    expect(JSON.stringify(rooms)).not.toContain('inventory')
  })

  it('9. the ADMIN moderates: report -> hide -> post leaves the feed -> restore; normal users cannot', async () => {
    const rep = await http(`/api/v1/posts/${t.postId}/report`, 'POST', { reason: 'Thông tin cần kiểm tra', severity: 'LOW' }, t.seeker.token)
    expect(rep.status).toBe(201)
    expect((await http('/api/v1/ops/reports', 'GET', undefined, t.landlord.token)).status).toBe(403)
    const queue = await http('/api/v1/ops/reports?status=OPEN', 'GET', undefined, t.admin.token)
    expect(queue.body.data.items.some((r: any) => r.postId === t.postId)).toBe(true)
    expect((await http(`/api/v1/ops/posts/${t.postId}/hide`, 'POST', { reason: 'Kiểm tra quy trình' }, t.landlord.token)).status).toBe(403)
    expect((await http(`/api/v1/ops/posts/${t.postId}/hide`, 'POST', { reason: 'Kiểm tra quy trình' }, t.admin.token)).status).toBe(200)
    const hidden = await http(`/api/v1/posts?q=${encodeURIComponent(prefix)}`)
    expect(hidden.body.data.items.some((p: any) => p.id === t.postId)).toBe(false)
    expect((await http(`/api/v1/ops/posts/${t.postId}/restore`, 'POST', { reason: 'Đã xác minh hợp lệ' }, t.admin.token)).status).toBe(200)
    const back = await http(`/api/v1/posts?q=${encodeURIComponent(prefix)}`)
    expect(back.body.data.items.some((p: any) => p.id === t.postId)).toBe(true)
  })

  it('10. tenant raises a maintenance ticket on the rented room; landlord resolves it; outsiders cannot', async () => {
    const ticket = await http('/api/v1/ops/maintenance', 'POST', { contractId: t.contractId, description: 'Đèn phòng ngủ bị hỏng' }, t.tenant.token)
    expect(ticket.status).toBe(201)
    expect((await http('/api/v1/ops/maintenance', 'POST', { contractId: t.contractId, description: 'Người ngoài gửi' }, t.seeker.token)).status).toBe(403)
    const res = await http(`/api/v1/ops/maintenance/${ticket.body.data.id}`, 'PATCH', { status: 'RESOLVED', note: 'Đã thay bóng đèn' }, t.landlord.token)
    expect(res.status).toBe(200)
    expect(res.body.data.status).toBe('RESOLVED')
  })
})
