import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `appt-ann-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let landlordA: Acct
let landlordB: Acct
let seeker: Acct
let activeTenant: Acct
let outsiderTenant: Acct

let houseAId = 0
let roomAId = 0
let contractAId = 0
let publishedPostId = 0

async function createAccount(name: string, role: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `ApptAnn ${name}`,
      roles: role,
      passwordHash: 'fixture-unused',
      status: 'ACTIVE',
    },
  })
  return {
    ...user,
    token: jwt.sign(
      {
        id: user.id,
        email: user.email,
        roles: [role],
        tokenVersion: user.tokenVersion,
        jti: randomUUID(),
      },
      process.env.JWT_SECRET!
    ),
  }
}

async function api(path: string, method = 'GET', body?: unknown, token: string | null = null) {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let json: any = {}
  try {
    json = text ? JSON.parse(text) : {}
  } catch {
    json = { raw: text }
  }
  return { status: res.status, body: json }
}

describe('Viewing Appointments & House Announcements API Integration', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'appointments-announcements-test-secret-32chars!'

    landlordA = await createAccount('landlordA', 'LANDLORD')
    landlordB = await createAccount('landlordB', 'LANDLORD')
    seeker = await createAccount('seeker', 'SEEKER')
    activeTenant = await createAccount('activeTenant', 'TENANT')
    outsiderTenant = await createAccount('outsiderTenant', 'TENANT')

    const houseA = await prisma.house.create({
      data: {
        ownerId: landlordA.id,
        name: `Khu trọ Minh Triều & Gia Sinh ${prefix}`,
        address: 'Phường Tân Phong, Quận 7, TP.HCM',
        status: 'ACTIVE',
        isDemo: false,
      },
    })
    houseAId = houseA.id

    const roomA = await prisma.room.create({
      data: {
        houseId: houseAId,
        roomNumber: 'P-101',
        monthlyRent: 4200000,
        area: 25,
        status: 'OCCUPIED',
      },
    })
    roomAId = roomA.id

    const contractA = await prisma.contract.create({
      data: {
        roomId: roomAId,
        landlordId: landlordA.id,
        tenantId: activeTenant.id,
        startDate: new Date(),
        monthlyRent: 4200000,
        deposit: 4200000,
        billingDay: 5,
        status: 'ACTIVE',
      },
    })
    contractAId = contractA.id

    const post = await prisma.post.create({
      data: {
        authorId: landlordA.id,
        type: 'FOR_RENT',
        title: `Phòng Studio Quận 7 ${prefix}`,
        content: 'Phòng rộng 25m2 có ban công thoáng mát, gần đại học.',
        price: 4200000,
        area: 25,
        location: 'Quận 7, TP.HCM',
        status: 'PUBLISHED',
        isDemo: false,
      },
    })
    publishedPostId = post.id

    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address() as { port: number }
    base = `http://127.0.0.1:${addr.port}`
  })

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    await prisma.viewingAppointment.deleteMany({ where: { postId: publishedPostId } })
    await prisma.houseAnnouncement.deleteMany({ where: { houseId: houseAId } })
    await prisma.notification.deleteMany({
      where: { userId: { in: [landlordA.id, landlordB.id, seeker.id, activeTenant.id, outsiderTenant.id] } },
    })
    if (publishedPostId) await prisma.post.deleteMany({ where: { id: publishedPostId } })
    if (contractAId) await prisma.contract.deleteMany({ where: { id: contractAId } })
    if (roomAId) await prisma.room.deleteMany({ where: { id: roomAId } })
    if (houseAId) await prisma.house.deleteMany({ where: { id: houseAId } })
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } })
  })

  // =========================================================================
  // FEATURE 1 (Hoàng Minh Triều): Đặt & Duyệt Lịch Hẹn Xem Phòng
  // =========================================================================
  describe('Feature 1 — Viewing Appointments (/api/v1/appointments)', () => {
    let firstAppointmentId = 0

    it('rejects unauthenticated booking, self-booking, past schedule, and invalid phone', async () => {
      const tomorrowIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString()

      // 1. Unauthenticated -> 401
      const unauth = await api('/api/v1/appointments', 'POST', {
        postId: publishedPostId,
        scheduledAt: tomorrowIso,
        contactPhone: '0901234567',
      })
      expect(unauth.status).toBe(401)

      // 2. Self-booking by post owner -> 400
      const selfBook = await api(
        '/api/v1/appointments',
        'POST',
        { postId: publishedPostId, scheduledAt: tomorrowIso, contactPhone: '0901234567' },
        landlordA.token
      )
      expect(selfBook.status).toBe(400)
      expect(selfBook.body.error.code).toBe('CANNOT_BOOK_OWN_POST')

      // 3. Past schedule -> 400
      const pastBook = await api(
        '/api/v1/appointments',
        'POST',
        { postId: publishedPostId, scheduledAt: pastIso, contactPhone: '0901234567' },
        seeker.token
      )
      expect(pastBook.status).toBe(400)
      expect(pastBook.body.error.code).toBe('INVALID_SCHEDULE_TIME')

      // 4. Invalid phone -> 400
      const badPhone = await api(
        '/api/v1/appointments',
        'POST',
        { postId: publishedPostId, scheduledAt: tomorrowIso, contactPhone: '123abc' },
        seeker.token
      )
      expect(badPhone.status).toBe(400)
      expect(badPhone.body.error.code).toBe('INVALID_PHONE')
    })

    it('creates a PENDING appointment, prevents duplicate PENDING on same post, and allows owner to CONFIRM', async () => {
      const tomorrowIso = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString()

      const created = await api(
        '/api/v1/appointments',
        'POST',
        {
          postId: publishedPostId,
          scheduledAt: tomorrowIso,
          contactPhone: '0909888777',
          note: 'Em xin phép ghé xem phòng lúc 10h sáng mai ạ.',
        },
        seeker.token
      )
      expect(created.status).toBe(201)
      expect(created.body.data.status).toBe('PENDING')
      expect(created.body.data.contactPhone).toBe('0909888777')
      firstAppointmentId = created.body.data.id

      // Duplicate PENDING on the same post -> 409
      const duplicate = await api(
        '/api/v1/appointments',
        'POST',
        {
          postId: publishedPostId,
          scheduledAt: tomorrowIso,
          contactPhone: '0909888777',
        },
        seeker.token
      )
      expect(duplicate.status).toBe(409)
      expect(duplicate.body.error.code).toBe('DUPLICATE_PENDING_APPOINTMENT')

      // Outsider cannot update -> 403
      const outsiderPatch = await api(
        `/api/v1/appointments/${firstAppointmentId}/status`,
        'PATCH',
        { status: 'CONFIRMED' },
        landlordB.token
      )
      expect(outsiderPatch.status).toBe(403)

      // Seeker cannot CONFIRM their own appointment -> 403
      const seekerConfirm = await api(
        `/api/v1/appointments/${firstAppointmentId}/status`,
        'PATCH',
        { status: 'CONFIRMED' },
        seeker.token
      )
      expect(seekerConfirm.status).toBe(403)

      // Post owner confirms with ownerReply -> 200
      const confirmed = await api(
        `/api/v1/appointments/${firstAppointmentId}/status`,
        'PATCH',
        {
          status: 'CONFIRMED',
          ownerReply: 'Mời em đến cổng số 15, gọi anh mở cửa nhé!',
        },
        landlordA.token
      )
      expect(confirmed.status).toBe(200)
      expect(confirmed.body.data.status).toBe('CONFIRMED')
      expect(confirmed.body.data.ownerReply).toContain('cổng số 15')

      // List incoming for owner and outgoing for seeker
      const incoming = await api('/api/v1/appointments?view=incoming', 'GET', undefined, landlordA.token)
      expect(incoming.status).toBe(200)
      expect(incoming.body.data.items.some((a: any) => a.id === firstAppointmentId && a.status === 'CONFIRMED')).toBe(true)

      const outgoing = await api('/api/v1/appointments?view=outgoing', 'GET', undefined, seeker.token)
      expect(outgoing.status).toBe(200)
      expect(outgoing.body.data.items.some((a: any) => a.id === firstAppointmentId)).toBe(true)
    })

    it('allows seeker to book again once previous is no longer PENDING and CANCEL while PENDING', async () => {
      const nextWeekIso = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString()

      const second = await api(
        '/api/v1/appointments',
        'POST',
        {
          postId: publishedPostId,
          scheduledAt: nextWeekIso,
          contactPhone: '0911222333',
        },
        seeker.token
      )
      expect(second.status).toBe(201)
      const secondId = second.body.data.id

      const cancelled = await api(
        `/api/v1/appointments/${secondId}/status`,
        'PATCH',
        { status: 'CANCELLED' },
        seeker.token
      )
      expect(cancelled.status).toBe(200)
      expect(cancelled.body.data.status).toBe('CANCELLED')
    })
  })

  // =========================================================================
  // FEATURE 2 (Nguyễn Gia Sinh): Bảng Thông Báo Nội Quy Khu Trọ
  // =========================================================================
  describe('Feature 2 — House Announcements (/api/v1/announcements)', () => {
    let normalAnnId = 0
    let urgentAnnId = 0

    it('enforces house ownership on creation and rejects non-landlords', async () => {
      // Tenant cannot create -> 403
      const tenantCreate = await api(
        '/api/v1/announcements',
        'POST',
        {
          houseId: houseAId,
          title: 'Thông báo giả mạo',
          content: 'Nội dung thử nghiệm không được phép tạo.',
        },
        activeTenant.token
      )
      expect(tenantCreate.status).toBe(403)

      // Another landlord cannot post to Landlord A's house -> 403
      const otherLandlord = await api(
        '/api/v1/announcements',
        'POST',
        {
          houseId: houseAId,
          title: 'Thông báo chéo khu trọ',
          content: 'Chủ trọ B không được đăng vào khu trọ của chủ trọ A.',
        },
        landlordB.token
      )
      expect(otherLandlord.status).toBe(403)
    })

    it('allows owner to create, pin, sort pinned first, and lets ONLY active-contract tenants view', async () => {
      // 1. Create a NORMAL unpinned announcement
      const resNormal = await api(
        '/api/v1/announcements',
        'POST',
        {
          houseId: houseAId,
          title: 'Nội quy giờ giấc khu trọ',
          content: 'Cổng chính khóa vân tay sau 23h30, vui lòng giữ trật tự hành lang.',
          priority: 'NORMAL',
          isPinned: false,
        },
        landlordA.token
      )
      expect(resNormal.status).toBe(201)
      normalAnnId = resNormal.body.data.id

      // 2. Create an URGENT announcement (unpinned initially, then pinned via PATCH)
      const resUrgent = await api(
        '/api/v1/announcements',
        'POST',
        {
          houseId: houseAId,
          title: 'Lịch bảo trì điện định kỳ sáng Chủ Nhật',
          content: 'Điện lực Quận 7 tạm ngắt điện từ 08h00 đến 10h00 để kiểm tra trạm biến áp.',
          priority: 'URGENT',
          isPinned: false,
        },
        landlordA.token
      )
      expect(resUrgent.status).toBe(201)
      urgentAnnId = resUrgent.body.data.id

      // Pin the first (older) normal announcement via PATCH and verify it jumps to index 0!
      const pinNormal = await api(
        `/api/v1/announcements/${normalAnnId}`,
        'PATCH',
        { isPinned: true },
        landlordA.token
      )
      expect(pinNormal.status).toBe(200)
      expect(pinNormal.body.data.isPinned).toBe(true)

      // Active tenant sees announcements for houseA, with pinned item first
      const tenantList = await api('/api/v1/announcements', 'GET', undefined, activeTenant.token)
      expect(tenantList.status).toBe(200)
      expect(tenantList.body.data.items.length).toBe(2)
      expect(tenantList.body.data.items[0].id).toBe(normalAnnId)
      expect(tenantList.body.data.items[0].isPinned).toBe(true)

      // Priority filter works
      const urgentOnly = await api('/api/v1/announcements?priority=URGENT', 'GET', undefined, activeTenant.token)
      expect(urgentOnly.status).toBe(200)
      expect(urgentOnly.body.data.items.length).toBe(1)
      expect(urgentOnly.body.data.items[0].id).toBe(urgentAnnId)

      // Outsider tenant (no ACTIVE contract in houseA) sees empty list and gets 403 when querying houseAId
      const outsiderList = await api('/api/v1/announcements', 'GET', undefined, outsiderTenant.token)
      expect(outsiderList.status).toBe(200)
      expect(outsiderList.body.data.items).toEqual([])

      const outsiderDirect = await api(
        `/api/v1/announcements?houseId=${houseAId}`,
        'GET',
        undefined,
        outsiderTenant.token
      )
      expect(outsiderDirect.status).toBe(403)
    })

    it('prevents non-owners from deleting and allows owner to delete announcement', async () => {
      const badDelete = await api(`/api/v1/announcements/${urgentAnnId}`, 'DELETE', undefined, landlordB.token)
      expect(badDelete.status).toBe(403)

      const okDelete = await api(`/api/v1/announcements/${urgentAnnId}`, 'DELETE', undefined, landlordA.token)
      expect(okDelete.status).toBe(200)
      expect(okDelete.body.data.deletedId).toBe(urgentAnnId)

      const remaining = await api(`/api/v1/announcements?houseId=${houseAId}`, 'GET', undefined, landlordA.token)
      expect(remaining.status).toBe(200)
      expect(remaining.body.data.items.length).toBe(1)
      expect(remaining.body.data.items[0].id).toBe(normalAnnId)
    })
  })
})
