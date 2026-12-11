import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `sp12-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let admin: Acct
let author: Acct
let reporter: Acct
let reporter2: Acct
let landlord: Acct
let tenant: Acct
let tenantOther: Acct
let otherLandlord: Acct

let postId = 0
let contractId = 0
let draftContractId = 0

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
  const json = (await res.json().catch(() => ({}))) as any
  return { status: res.status, body: json }
}

describe('Sprint 12 — Moderation, Author Notifications & Maintenance Tickets (US-111..US-116)', () => {
  beforeAll(async () => {
    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address()
    base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`

    admin = await createAccount('admin', 'ADMIN')
    author = await createAccount('author', 'LANDLORD')
    reporter = await createAccount('reporter', 'TENANT')
    reporter2 = await createAccount('reporter2', 'TENANT')
    landlord = await createAccount('landlord', 'LANDLORD')
    tenant = await createAccount('tenant', 'TENANT')
    tenantOther = await createAccount('tenantother', 'TENANT')
    otherLandlord = await createAccount('otherll', 'LANDLORD')

    const post = await prisma.post.create({
      data: {
        authorId: author.id,
        type: 'FOR_RENT',
        title: `Tin nghi ngờ lừa đảo ${prefix}`,
        content: 'Cọc trước 100% không cần xem phòng.',
        price: 1000000,
        location: 'Quận 1, TP.HCM',
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
    })
    postId = post.id

    const house = await prisma.house.create({ data: { ownerId: landlord.id, name: `Nhà ${prefix}`, address: '1 Bảo Trì, TP.HCM' } })
    const room = await prisma.room.create({ data: { houseId: house.id, roomNumber: 'M101', monthlyRent: 3000000, status: 'OCCUPIED' } })
    const room2 = await prisma.room.create({ data: { houseId: house.id, roomNumber: 'M102', monthlyRent: 3000000 } })
    contractId = (
      await prisma.contract.create({
        data: { roomId: room.id, landlordId: landlord.id, tenantId: tenant.id, startDate: new Date('2026-01-01'), endDate: new Date('2027-12-31'), monthlyRent: 3000000, status: 'ACTIVE' },
      })
    ).id
    draftContractId = (
      await prisma.contract.create({
        data: { roomId: room2.id, landlordId: landlord.id, tenantId: tenant.id, startDate: new Date('2026-01-01'), endDate: new Date('2027-12-31'), monthlyRent: 3000000, status: 'DRAFT' },
      })
    ).id
  })

  afterAll(async () => {
    const ids = [admin, author, reporter, reporter2, landlord, tenant, tenantOther, otherLandlord].map((u) => u.id)
    await prisma.maintenanceRequest.deleteMany({ where: { contractId: { in: [contractId, draftContractId] } } })
    await prisma.notification.deleteMany({ where: { userId: { in: ids } } })
    await prisma.postReport.deleteMany({ where: { postId } })
    await prisma.post.deleteMany({ where: { id: postId } })
    await prisma.contract.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.room.deleteMany({ where: { house: { ownerId: landlord.id } } })
    await prisma.house.deleteMany({ where: { ownerId: landlord.id } })
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('US-111..US-114: report with reason/detail, rate-limit/duplicate guard, admin queue filter, hide/restore with mandatory reason, author notification without reporter identity', async () => {
    // US-111: reason required; duplicate blocked; cannot report own post
    const bad = await api(`/api/v1/posts/${postId}/report`, 'POST', { reason: 'x' }, reporter.token)
    expect(bad.status).toBe(400)
    const own = await api(`/api/v1/posts/${postId}/report`, 'POST', { reason: 'Tự báo cáo' }, author.token)
    expect(own.status).toBe(400)
    const r1 = await api(`/api/v1/posts/${postId}/report`, 'POST', { reason: 'Dấu hiệu lừa đảo', detail: 'Đòi cọc 100%', severity: 'HIGH' }, reporter.token)
    expect(r1.status).toBe(201)
    const dup = await api(`/api/v1/posts/${postId}/report`, 'POST', { reason: 'Dấu hiệu lừa đảo' }, reporter.token)
    expect(dup.status).toBe(409)
    const r2 = await api(`/api/v1/posts/${postId}/report`, 'POST', { reason: 'Spam' , severity: 'LOW'}, reporter2.token)
    expect(r2.status).toBe(201)

    // US-112: only ADMIN sees the queue; filter by status & severity; HIGH first
    const denied = await api('/api/v1/ops/reports', 'GET', undefined, author.token)
    expect(denied.status).toBe(403)
    const queue = await api('/api/v1/ops/reports?status=OPEN', 'GET', undefined, admin.token)
    expect(queue.status).toBe(200)
    const mine = queue.body.data.items.filter((i: any) => i.postId === postId)
    expect(mine).toHaveLength(2)
    expect(mine[0].severity).toBe('HIGH')
    const high = await api('/api/v1/ops/reports?severity=HIGH', 'GET', undefined, admin.token)
    expect(high.body.data.items.every((i: any) => i.severity === 'HIGH')).toBe(true)

    // Move to IN_REVIEW records moderator + time
    const reportId = mine[0].id
    const inReview = await api(`/api/v1/ops/reports/${reportId}`, 'PATCH', { status: 'IN_REVIEW' }, admin.token)
    expect(inReview.status).toBe(200)
    expect(inReview.body.data.moderatorId).toBe(admin.id)
    expect(inReview.body.data.moderatedAt).toBeTruthy()
    const noResolution = await api(`/api/v1/ops/reports/${reportId}`, 'PATCH', { status: 'RESOLVED' }, admin.token)
    expect(noResolution.status).toBe(400)

    // US-113: hide needs ADMIN + reason; post disappears from public feed; audit logged
    const noPerm = await api(`/api/v1/ops/posts/${postId}/hide`, 'POST', { reason: 'Vi phạm quy định' }, author.token)
    expect(noPerm.status).toBe(403)
    const noReason = await api(`/api/v1/ops/posts/${postId}/hide`, 'POST', { reason: '' }, admin.token)
    expect(noReason.status).toBe(400)
    const hid = await api(`/api/v1/ops/posts/${postId}/hide`, 'POST', { reason: 'Nội dung có dấu hiệu lừa đảo' }, admin.token)
    expect(hid.status).toBe(200)
    expect(hid.body.data.moderationStatus).toBe('REJECTED')
    const feed = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}`)
    expect(feed.body.data.items.some((p: any) => p.id === postId)).toBe(false)
    const audit = await prisma.auditLog.findFirst({ where: { action: 'POST_HIDDEN_BY_ADMIN', resourceId: postId } })
    expect(audit).not.toBeNull()

    // US-114: author gets a notification with reason + edit link and NO reporter identity
    const notes = await api('/api/v1/ops/notifications', 'GET', undefined, author.token)
    expect(notes.status).toBe(200)
    const n = notes.body.data.items.find((x: any) => x.type === 'POST_HIDDEN')
    expect(n).toBeDefined()
    expect(n.body).toContain('lừa đảo')
    expect(n.linkUrl).toContain(`/marketplace?edit=${postId}`)
    const serialized = JSON.stringify(n)
    expect(serialized).not.toContain(reporter.email)
    expect(serialized).not.toContain(String(reporter.fullName))
    expect(notes.body.data.unread).toBeGreaterThanOrEqual(1)
    // another user never sees it
    const otherNotes = await api('/api/v1/ops/notifications', 'GET', undefined, reporter.token)
    expect(otherNotes.body.data.items.some((x: any) => x.type === 'POST_HIDDEN')).toBe(false)

    // Restore requires reason and returns the post to the feed
    const rest = await api(`/api/v1/ops/posts/${postId}/restore`, 'POST', { reason: 'Đã xác minh hợp lệ sau khi liên hệ' }, admin.token)
    expect(rest.status).toBe(200)
    const feed2 = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}`)
    expect(feed2.body.data.items.some((p: any) => p.id === postId)).toBe(true)
    const readRes = await api(`/api/v1/ops/notifications/${n.id}/read`, 'POST', {}, author.token)
    expect(readRes.body.data.updated).toBe(1)
  })

  it('US-115 & US-116: only the right tenant opens a ticket on an ACTIVE contract; landlord updates progress and handler is recorded', async () => {
    // Wrong tenant / draft contract / bad input
    const wrongTenant = await api('/api/v1/ops/maintenance', 'POST', { contractId, description: 'Vòi nước bị rò rỉ' }, tenantOther.token)
    expect(wrongTenant.status).toBe(403)
    const draft = await api('/api/v1/ops/maintenance', 'POST', { contractId: draftContractId, description: 'Vòi nước bị rò rỉ' }, tenant.token)
    expect(draft.status).toBe(409)
    const shortDesc = await api('/api/v1/ops/maintenance', 'POST', { contractId, description: 'ab' }, tenant.token)
    expect(shortDesc.status).toBe(400)
    const badPhoto = await api('/api/v1/ops/maintenance', 'POST', { contractId, description: 'Vòi nước bị rò rỉ', photos: ['javascript:alert(1)'] }, tenant.token)
    expect(badPhoto.status).toBe(400)

    const ok = await api('/api/v1/ops/maintenance', 'POST', { contractId, description: 'Vòi nước bồn rửa bị rò rỉ', photos: ['/images/cat-mini-apt.jpg'] }, tenant.token)
    expect(ok.status).toBe(201)
    expect(ok.body.data.contractId).toBe(contractId)
    expect(ok.body.data.status).toBe('OPEN')
    const ticketId = ok.body.data.id

    // Visibility: tenant & landlord see it, other landlord/tenant do not
    const lList = await api('/api/v1/ops/maintenance', 'GET', undefined, landlord.token)
    expect(lList.body.data.items.some((t: any) => t.id === ticketId && t.isOwner)).toBe(true)
    const oList = await api('/api/v1/ops/maintenance', 'GET', undefined, otherLandlord.token)
    expect(oList.body.data.items.some((t: any) => t.id === ticketId)).toBe(false)
    const tList = await api('/api/v1/ops/maintenance', 'GET', undefined, tenantOther.token)
    expect(tList.body.data.items.some((t: any) => t.id === ticketId)).toBe(false)

    // US-116: tenant & foreign landlord cannot update; owner can; handler recorded
    expect((await api(`/api/v1/ops/maintenance/${ticketId}`, 'PATCH', { status: 'IN_PROGRESS' }, tenant.token)).status).toBe(403)
    expect((await api(`/api/v1/ops/maintenance/${ticketId}`, 'PATCH', { status: 'IN_PROGRESS' }, otherLandlord.token)).status).toBe(403)
    expect((await api(`/api/v1/ops/maintenance/${ticketId}`, 'PATCH', { status: 'DONE' }, landlord.token)).status).toBe(400)
    const prog = await api(`/api/v1/ops/maintenance/${ticketId}`, 'PATCH', { status: 'IN_PROGRESS', note: 'Đã hẹn thợ' }, landlord.token)
    expect(prog.status).toBe(200)
    expect(prog.body.data.status).toBe('IN_PROGRESS')
    expect(prog.body.data.handledBy).toBe(landlord.id)
    expect((await api(`/api/v1/ops/maintenance/${ticketId}`, 'PATCH', { status: 'RESOLVED' }, landlord.token)).status).toBe(400)
    const done = await api(`/api/v1/ops/maintenance/${ticketId}`, 'PATCH', { status: 'RESOLVED', note: 'Đã thay vòi mới' }, landlord.token)
    expect(done.body.data.status).toBe('RESOLVED')
    expect(done.body.data.resolvedAt).toBeTruthy()

    // Tenant is notified of progress
    const tn = await api('/api/v1/ops/notifications', 'GET', undefined, tenant.token)
    expect(tn.body.data.items.some((x: any) => x.type === 'MAINTENANCE_UPDATE')).toBe(true)
  })
})
