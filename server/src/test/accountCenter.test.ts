import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `ac-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let admin: Acct
let landlord: Acct
let seeker: Acct
let collaborator: Acct
let multiRoleUser: Acct

async function createAccount(name: string, rolesCsv: string, plainPwd = 'InitialPass123!') {
  const passwordHash = await bcrypt.hash(plainPwd, 10)
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `AccountCenter ${name}`,
      roles: rolesCsv,
      passwordHash,
      status: 'ACTIVE',
    },
  })
  const roleArr = rolesCsv.split(',').map((r) => r.trim()).filter(Boolean)
  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      roles: roleArr,
      tokenVersion: user.tokenVersion,
      jti: randomUUID(),
    },
    process.env.JWT_SECRET!
  )
  await prisma.session.create({
    data: {
      userId: user.id,
      sessionToken: token,
      userAgent: 'Vitest AccountCenter Suite',
      ipAddress: '127.0.0.1',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  })
  return { ...user, token }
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

describe('Complete Multi-Role Account Center API & RBAC Integration', () => {
  const createdPostIds: number[] = []

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'account-center-integration-test-secret-32c!'
    admin = await createAccount('admin', 'ADMIN')
    landlord = await createAccount('landlord', 'LANDLORD')
    seeker = await createAccount('seeker', 'SEEKER')
    collaborator = await createAccount('collab', 'COLLABORATOR')
    multiRoleUser = await createAccount('multi', 'LANDLORD,TENANT,COLLABORATOR')

    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address() as { port: number }
    base = `http://127.0.0.1:${addr.port}`
  })

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    const users = await prisma.user.findMany({
      where: { email: { startsWith: prefix } },
      select: { id: true },
    })
    const ids = users.map((u) => u.id)
    if (createdPostIds.length) {
      await prisma.post.deleteMany({ where: { id: { in: createdPostIds } } })
    }
    if (ids.length) {
      await prisma.supportTicket.deleteMany({ where: { userId: { in: ids } } })
      await prisma.notification.deleteMany({ where: { userId: { in: ids } } })
      await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } })
      await prisma.session.deleteMany({ where: { userId: { in: ids } } })
      await prisma.user.deleteMany({ where: { id: { in: ids } } })
    }
  })

  it('enforces backend role-context checks on GET /api/v1/account/summary for single and multi-role users', async () => {
    // Guest -> 401
    expect((await api('/api/v1/account/summary')).status).toBe(401)

    // Single-role SEEKER cannot switch context to LANDLORD or ADMIN -> 403
    const seekerAsLandlord = await api('/api/v1/account/summary?role=LANDLORD', 'GET', undefined, seeker.token)
    expect(seekerAsLandlord.status).toBe(403)
    expect(seekerAsLandlord.body.error.code).toBe('ROLE_CONTEXT_FORBIDDEN')

    const seekerAsAdmin = await api('/api/v1/account/summary?role=ADMIN', 'GET', undefined, seeker.token)
    expect(seekerAsAdmin.status).toBe(403)

    // Multi-role user (LANDLORD,TENANT,COLLABORATOR) can query all 3 authorized contexts, blocked from ADMIN
    for (const allowedRole of ['LANDLORD', 'TENANT', 'COLLABORATOR']) {
      const ok = await api(`/api/v1/account/summary?role=${allowedRole}`, 'GET', undefined, multiRoleUser.token)
      expect(ok.status).toBe(200)
      expect(ok.body.data.account.activeRole).toBe(allowedRole)
      expect(ok.body.data.account.authorizedRoles).toEqual(
        expect.arrayContaining(['LANDLORD', 'TENANT', 'COLLABORATOR'])
      )
    }

    const multiAsAdmin = await api('/api/v1/account/summary?role=ADMIN', 'GET', undefined, multiRoleUser.token)
    expect(multiAsAdmin.status).toBe(403)
  })

  it('updates phone with uniqueness check and changes password with currentPassword verification + audit log', async () => {
    const uniquePhone = `09${Math.floor(10000000 + Math.random() * 89999999)}`

    const upd1 = await api(
      '/api/v1/auth/profile',
      'PATCH',
      { fullName: 'Chủ trọ Minh Triều Pro', phone: uniquePhone },
      landlord.token
    )
    expect(upd1.status).toBe(200)
    const meAfter = await api('/api/v1/auth/me', 'GET', undefined, landlord.token)
    expect(meAfter.body.data.phone).toBe(uniquePhone)

    // Duplicate phone on another user -> 409
    const dupPhone = await api('/api/v1/auth/profile', 'PATCH', { phone: uniquePhone }, seeker.token)
    expect(dupPhone.status).toBe(409)
    expect(dupPhone.body.error.code).toBe('PHONE_ALREADY_IN_USE')

    // Wrong current password -> 400
    const badPwd = await api(
      '/api/v1/auth/change-password',
      'POST',
      { currentPassword: 'WrongPassword!', newPassword: 'NewStrongPassword123!' },
      seeker.token
    )
    expect(badPwd.status).toBe(400)
    expect(badPwd.body.error.code).toBe('INVALID_CURRENT_PASSWORD')

    // Valid password change -> 200 & audit log recorded
    const okPwd = await api(
      '/api/v1/auth/change-password',
      'POST',
      { currentPassword: 'InitialPass123!', newPassword: 'NewStrongPassword123!' },
      seeker.token
    )
    expect(okPwd.status).toBe(200)

    const audit = await prisma.auditLog.findFirst({
      where: { userId: seeker.id, action: 'PASSWORD_CHANGED' },
    })
    expect(audit).toBeTruthy()
  })

  it('allows authorized COLLABORATOR to create FOR_RENT Wizard post with videoUrl while keeping contactPhone private', async () => {
    const ctvHouse = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Khu trọ CTV ${prefix}`,
        address: 'Phường Tân Phong, Quận 7, TP.HCM',
        status: 'ACTIVE',
      },
    })
    const ctvRoom = await prisma.room.create({
      data: {
        houseId: ctvHouse.id,
        roomNumber: 'CTV-101',
        monthlyRent: 4300000,
        area: 26,
        status: 'AVAILABLE',
        isHidden: false,
      },
    })
    await prisma.houseCollaborator.create({
      data: { userId: collaborator.id, houseId: ctvHouse.id, status: 'ACTIVE' },
    })

    try {
      // Reject unsafe video URL
      const badVideo = await api(
        '/api/v1/posts',
        'POST',
        {
          type: 'FOR_RENT',
          roomId: ctvRoom.id,
          title: 'Phòng Studio Quận 7 kiểm thử video',
          price: 4300000,
          location: 'Phường Tân Phong, Quận 7, TP.HCM',
          videoUrl: 'javascript:alert(1)',
        },
        collaborator.token
      )
      expect(badVideo.status).toBe(400)
      expect(badVideo.body.error.code).toBe('INVALID_VIDEO_URL')

      // Valid authorized COLLABORATOR FOR_RENT post with YouTube videoUrl & contact fields
      const created = await api(
        '/api/v1/posts',
        'POST',
        {
          type: 'FOR_RENT',
          roomId: ctvRoom.id,
          title: 'Studio ban công Quận 7 đăng từ Wizard CTV',
          content: 'Phòng thoáng mát 26m2 đầy đủ nội thất, giờ giấc tự do.',
          price: 4300000,
          area: 26,
          location: 'Phường Tân Phong, Quận 7, TP.HCM',
          videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          contactName: 'CTV Nguyễn Gia Sinh',
          contactPhone: '0912345678',
          photos: ['/images/room-studio.jpg'],
        },
        collaborator.token
      )
      expect(created.status).toBe(201)
      createdPostIds.push(created.body.data.id)
      expect(created.body.data.videoUrl).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
      expect(created.body.data.contactPhone).toBe('0912345678')

      // Publish post
      const pub = await api(`/api/v1/posts/${created.body.data.id}/publish`, 'POST', undefined, collaborator.token)
      expect(pub.status).toBe(200)

      // Public anonymous viewer sees videoUrl & contactName, NEVER raw contactPhone
      const publicDetail = await api(`/api/v1/posts/${created.body.data.id}`, 'GET')
      expect(publicDetail.status).toBe(200)
      expect(publicDetail.body.data.videoUrl).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
      expect(publicDetail.body.data.contactName).toBe('CTV Nguyễn Gia Sinh')
      expect(publicDetail.body.data.contactPhone).toBeNull()
    } finally {
      await prisma.post.deleteMany({ where: { roomId: ctvRoom.id } })
      await prisma.houseCollaborator.deleteMany({ where: { houseId: ctvHouse.id } })
      await prisma.room.deleteMany({ where: { id: ctvRoom.id } })
      await prisma.house.deleteMany({ where: { id: ctvHouse.id } })
    }
  })

  it('isolates Support Tickets per user and allows only ADMIN to view all & resolve with notification', async () => {
    const ticketRes = await api(
      '/api/v1/account/support-tickets',
      'POST',
      {
        category: 'ACCOUNT',
        subject: 'Yêu cầu hướng dẫn sử dụng đa vai trò',
        message: 'Xin hướng dẫn cách chuyển đổi giữa Chủ trọ và Khách thuê trên thanh điều hướng.',
        roleContext: 'LANDLORD',
      },
      landlord.token
    )
    expect(ticketRes.status).toBe(201)
    const ticketId = ticketRes.body.data.id

    // Seeker cannot see landlord's ticket or request scope=all or update status
    const seekerOwn = await api('/api/v1/account/support-tickets', 'GET', undefined, seeker.token)
    expect(seekerOwn.status).toBe(200)
    expect(seekerOwn.body.data.items).toEqual([])

    expect((await api('/api/v1/account/support-tickets?scope=all', 'GET', undefined, seeker.token)).status).toBe(403)
    expect(
      (await api(`/api/v1/account/support-tickets/${ticketId}`, 'PATCH', { status: 'RESOLVED' }, seeker.token)).status
    ).toBe(403)

    // ADMIN views scope=all and resolves ticket
    const adminAll = await api('/api/v1/account/support-tickets?scope=all', 'GET', undefined, admin.token)
    expect(adminAll.status).toBe(200)
    expect(adminAll.body.data.items.some((t: any) => t.id === ticketId)).toBe(true)

    const resolved = await api(
      `/api/v1/account/support-tickets/${ticketId}`,
      'PATCH',
      { status: 'RESOLVED', adminReply: 'Bạn chọn mục Chuyển ngữ cảnh vai trò ngay đầu Sidebar nhé!' },
      admin.token
    )
    expect(resolved.status).toBe(200)
    expect(resolved.body.data.status).toBe('RESOLVED')
  })

  it('protects Admin Users Directory (GET /api/v1/users & PATCH /:id/status) strictly to ADMIN', async () => {
    expect((await api('/api/v1/users', 'GET', undefined, landlord.token)).status).toBe(403)

    const list = await api(`/api/v1/users?q=${encodeURIComponent(prefix)}`, 'GET', undefined, admin.token)
    expect(list.status).toBe(200)
    expect(list.body.data.users.length).toBeGreaterThanOrEqual(5)
    expect(list.body.data.users[0].passwordHash).toBeUndefined()

    // Admin cannot self-suspend
    const selfSuspend = await api(
      `/api/v1/users/${admin.id}/status`,
      'PATCH',
      { status: 'SUSPENDED' },
      admin.token
    )
    expect(selfSuspend.status).toBe(400)
  })
})
