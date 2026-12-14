import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `pubfix-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let pureAdmin: Acct
let adminAndLandlord: Acct
let landlordA: Acct
let landlordB: Acct
let authorizedCtv: Acct
let unauthorizedCtv: Acct
let tenant: Acct

let houseAId = 0
let houseBId = 0
let roomAvailableA = 0
let roomOccupiedA = 0
let roomHiddenA = 0
let roomAvailableB = 0

async function createAccount(name: string, rolesCsv: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `PubFix ${name}`,
      roles: rolesCsv,
      passwordHash: 'fixture-unused',
      status: 'ACTIVE',
    },
  })
  const roles = rolesCsv.split(',').map((r) => r.trim()).filter(Boolean)
  const token = jwt.sign(
    { id: user.id, email: user.email, roles, tokenVersion: user.tokenVersion, jti: randomUUID() },
    process.env.JWT_SECRET!
  )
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

describe('Marketplace Post Publish Root-Cause Fix (>64KB Photos, ADMIN/CTV RBAC, Anti-Duplicate & Status Codes)', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'post-publish-fix-test-secret-32chars!'
    pureAdmin = await createAccount('pureAdmin', 'ADMIN')
    adminAndLandlord = await createAccount('adminLandlord', 'ADMIN,LANDLORD')
    landlordA = await createAccount('landlordA', 'LANDLORD')
    landlordB = await createAccount('landlordB', 'LANDLORD')
    authorizedCtv = await createAccount('authCtv', 'COLLABORATOR')
    unauthorizedCtv = await createAccount('unauthCtv', 'COLLABORATOR')
    tenant = await createAccount('tenant', 'TENANT')

    const hA = await prisma.house.create({
      data: {
        ownerId: landlordA.id,
        name: `Nhà trọ A ${prefix}`,
        address: '100 Nguyễn Thị Thập, Quận 7, TP.HCM',
        status: 'ACTIVE',
      },
    })
    houseAId = hA.id

    const hB = await prisma.house.create({
      data: {
        ownerId: landlordB.id,
        name: `Nhà trọ B ${prefix}`,
        address: '200 Điện Biên Phủ, Bình Thạnh, TP.HCM',
        status: 'ACTIVE',
      },
    })
    houseBId = hB.id

    roomAvailableA = (
      await prisma.room.create({
        data: { houseId: houseAId, roomNumber: 'A101', monthlyRent: 4500000, area: 25, status: 'AVAILABLE', isHidden: false },
      })
    ).id

    roomOccupiedA = (
      await prisma.room.create({
        data: { houseId: houseAId, roomNumber: 'A102', monthlyRent: 4500000, area: 25, status: 'OCCUPIED', isHidden: false },
      })
    ).id

    roomHiddenA = (
      await prisma.room.create({
        data: { houseId: houseAId, roomNumber: 'A103', monthlyRent: 4500000, area: 25, status: 'AVAILABLE', isHidden: true },
      })
    ).id

    roomAvailableB = (
      await prisma.room.create({
        data: { houseId: houseBId, roomNumber: 'B201', monthlyRent: 5200000, area: 30, status: 'AVAILABLE', isHidden: false },
      })
    ).id

    await prisma.houseCollaborator.create({
      data: { userId: authorizedCtv.id, houseId: houseAId, status: 'ACTIVE' },
    })

    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address() as { port: number }
    base = `http://127.0.0.1:${addr.port}`
  })

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } })
    const ids = users.map((u) => u.id)
    if (ids.length) {
      await prisma.post.deleteMany({ where: { authorId: { in: ids } } })
      await prisma.houseCollaborator.deleteMany({ where: { houseId: { in: [houseAId, houseBId] } } })
      await prisma.room.deleteMany({ where: { houseId: { in: [houseAId, houseBId] } } })
      await prisma.house.deleteMany({ where: { id: { in: [houseAId, houseBId] } } })
      await prisma.user.deleteMany({ where: { id: { in: ids } } })
    }
  })

  it('1. stores >64KB (180KB) base64 room photos on MEDIUMTEXT without HTTP 500 and publishes cleanly for LANDLORD', async () => {
    const largeValidPhoto = 'data:image/jpeg;base64,' + 'A'.repeat(180_000)

    const draft = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'LANDLORD',
        requirePhotos: true,
        roomId: roomAvailableA,
        title: `Studio Quận 7 ảnh thực tế 180KB ${prefix}`,
        content: 'Phòng mới sơn sửa, đầy đủ nội thất, ban công hướng Nam.',
        price: 4500000,
        area: 25,
        location: '100 Nguyễn Thị Thập, Quận 7, TP.HCM',
        photos: [largeValidPhoto],
        contactName: 'Chủ trọ A',
        contactPhone: '0909123456',
      },
      landlordA.token
    )
    expect(draft.status).toBe(201)
    expect(draft.body.data.status).toBe('DRAFT')
    expect(draft.body.data.photos[0].url.length).toBeGreaterThan(180_000)

    // Reload / GET detail preserves full draft data
    const reloaded = await api(`/api/v1/posts/${draft.body.data.id}`, 'GET', undefined, landlordA.token)
    expect(reloaded.status).toBe(200)
    expect(reloaded.body.data.contactPhone).toBe('0909123456')

    // Publish twice -> idempotent 200 without duplicating post
    const [pub1, pub2] = await Promise.all([
      api(`/api/v1/posts/${draft.body.data.id}/publish`, 'POST', undefined, landlordA.token),
      api(`/api/v1/posts/${draft.body.data.id}/publish`, 'POST', undefined, landlordA.token),
    ])
    expect(pub1.status).toBe(200)
    expect(pub2.status).toBe(200)
    expect(pub1.body.data.status).toBe('PUBLISHED')

    // Anonymous public view hides contactPhone
    const pubDetail = await api(`/api/v1/posts/${draft.body.data.id}`, 'GET')
    expect(pubDetail.status).toBe(200)
    expect(pubDetail.body.data.contactPhone).toBeNull()
  })

  it('2. enforces BUSINESS_RULES on pure ADMIN and multi-role ADMIN+LANDLORD (never bypasses room ownership)', async () => {
    // Pure ADMIN cannot create posts -> 403
    const adminTry = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        title: 'Admin thử tạo tin cho thuê',
        price: 4000000,
        location: 'Quận 1, TP.HCM',
      },
      pureAdmin.token
    )
    expect(adminTry.status).toBe(403)
    expect(adminTry.body.error.code).toBe('ADMIN_CANNOT_CREATE_POST')

    // Pure ADMIN eligible-rooms returns empty (no ownership bypass)
    const adminRooms = await api('/api/v1/posts/eligible-rooms', 'GET', undefined, pureAdmin.token)
    expect(adminRooms.status).toBe(200)
    expect(adminRooms.body.data.items).toEqual([])

    // Multi-role ADMIN+LANDLORD posting while still in ADMIN context -> 403
    const wrongContext = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'ADMIN',
        title: 'Admin+Landlord chưa chuyển role',
        price: 4000000,
        location: 'Quận 7, TP.HCM',
      },
      adminAndLandlord.token
    )
    expect(wrongContext.status).toBe(403)
    expect(wrongContext.body.error.code).toBe('ADMIN_CONTEXT_CANNOT_POST')

    // Multi-role ADMIN+LANDLORD in LANDLORD context CANNOT use ADMIN role to link Landlord B's room -> 403
    const bypassAttempt = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'LANDLORD',
        roomId: roomAvailableB,
        title: 'Thử dùng quyền Admin đăng phòng của chủ trọ B',
        price: 5200000,
        location: 'Bình Thạnh, TP.HCM',
      },
      adminAndLandlord.token
    )
    expect(bypassAttempt.status).toBe(403)

    // Multi-role ADMIN+LANDLORD in LANDLORD context CAN create own standalone listing legitimately -> 201
    const okLandlordCtx = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'LANDLORD',
        title: `Tin chính chủ của tài khoản đa vai trò ${prefix}`,
        price: 4100000,
        location: 'Quận 7, TP.HCM',
        photos: ['/images/room-studio.jpg'],
      },
      adminAndLandlord.token
    )
    expect(okLandlordCtx.status).toBe(201)
  })

  it('3. allows authorized COLLABORATOR on assigned AVAILABLE room and rejects unauthorized COLLABORATOR', async () => {
    // Unauthorized COLLABORATOR without roomId -> 403 CTV_ROOM_REQUIRED
    const noRoom = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'COLLABORATOR',
        title: 'CTV thử đăng không gắn phòng được giao',
        price: 3900000,
        location: 'Quận 7, TP.HCM',
      },
      unauthorizedCtv.token
    )
    expect(noRoom.status).toBe(403)
    expect(noRoom.body.error.code).toBe('CTV_ROOM_REQUIRED')

    // Unauthorized COLLABORATOR trying to link houseA's room -> 403 FORBIDDEN
    const wrongHouse = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'COLLABORATOR',
        roomId: roomAvailableA,
        title: 'CTV chưa cấp quyền thử gắn phòng A101',
        price: 4500000,
        location: 'Quận 7, TP.HCM',
      },
      unauthorizedCtv.token
    )
    expect(wrongHouse.status).toBe(403)

    // Authorized COLLABORATOR on houseA's AVAILABLE room -> 201 + publish 200
    const okCtv = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'COLLABORATOR',
        requirePhotos: true,
        roomId: roomAvailableA,
        title: `CTV được cấp quyền đăng phòng A101 ${prefix}`,
        photos: ['/images/room-loft.jpg'],
      },
      authorizedCtv.token
    )
    expect(okCtv.status).toBe(201)
    const pubCtv = await api(`/api/v1/posts/${okCtv.body.data.id}/publish`, 'POST', undefined, authorizedCtv.token)
    expect(pubCtv.status).toBe(200)
  })

  it('4. prevents duplicate post creation on double-click (409), blocks OCCUPIED/isHidden rooms, distinguishes 400/401/422, and keeps REVIEW in PENDING_REVIEW', async () => {
    // 401 unauthenticated
    expect((await api('/api/v1/posts', 'POST', { type: 'FOR_RENT', title: 'No token' })).status).toBe(401)

    // 400 missing required photos when requirePhotos=true
    const noPhotos = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        requirePhotos: true,
        title: 'Phòng thiếu ảnh khi xuất bản từ Wizard',
        price: 3500000,
        location: 'Quận 7, TP.HCM',
        photos: [],
      },
      landlordA.token
    )
    expect(noPhotos.status).toBe(400)
    expect(noPhotos.body.error.code).toBe('PHOTOS_REQUIRED')

    // 400 OCCUPIED & isHidden rooms blocked
    expect(
      (
        await api(
          '/api/v1/posts',
          'POST',
          { type: 'FOR_RENT', roomId: roomOccupiedA, title: 'Thử đăng phòng OCCUPIED' },
          landlordA.token
        )
      ).status
    ).toBe(400)
    expect(
      (
        await api(
          '/api/v1/posts',
          'POST',
          { type: 'FOR_RENT', roomId: roomHiddenA, title: 'Thử đăng phòng ẩn' },
          landlordA.token
        )
      ).status
    ).toBe(400)

    // 422 value out of range (instead of 500 MySQL DECIMAL overflow)
    const overflowPrice = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        title: 'Phòng nhập nhầm giá hàng chục tỷ',
        price: 99_000_000_000,
        location: 'Quận 7, TP.HCM',
      },
      landlordA.token
    )
    expect(overflowPrice.status).toBe(422)
    expect(overflowPrice.body.error.code).toBe('VALUE_OUT_OF_RANGE')

    // 409 anti-duplicate when user double-clicks submit concurrently
    const dupPayload = {
      type: 'FOR_RENT',
      title: `Kiểm thử chống bấm đúp hai lần ${prefix}`,
      price: 4200000,
      location: '100 Nguyễn Thị Thập, Quận 7, TP.HCM',
      photos: ['/images/room-student.jpg'],
    }
    const [r1, r2] = await Promise.all([
      api('/api/v1/posts', 'POST', dupPayload, landlordA.token),
      api('/api/v1/posts', 'POST', dupPayload, landlordA.token),
    ])
    const statuses = [r1.status, r2.status].sort()
    expect(statuses).toEqual([201, 409])

    const countInDb = await prisma.post.count({
      where: { authorId: landlordA.id, title: dupPayload.title },
    })
    expect(countInDb).toBe(1)

    // REVIEW post stays PENDING_REVIEW even after author calls publish
    const rev = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'REVIEW',
        title: `Review thực tế khu trọ ${prefix}`,
        content: 'Khu trọ sạch sẽ, hành lang thoáng, chủ trọ hỗ trợ sửa điện nước nhanh chóng.',
        location: 'Quận 7, TP.HCM',
        rating: 5,
      },
      tenant.token
    )
    expect(rev.status).toBe(201)
    const revPub = await api(`/api/v1/posts/${rev.body.data.id}/publish`, 'POST', undefined, tenant.token)
    expect(revPub.status).toBe(200)
    expect(revPub.body.data.moderationStatus).toBe('PENDING_REVIEW')

    // Public feed must NOT expose unapproved REVIEW post
    const feed = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}&type=REVIEW`)
    expect(feed.body.data.items).toEqual([])
  })

  it('5. accepts multi-photo (>4MB total JSON) uploads, creates ListingRoomLink, shows published FOR_RENT in Marketplace feed, rejects NaN coordinates with 400, and blocks ADMIN 1-click sync bypass', async () => {
    // 5 photos × ~950KB = ~4.75MB JSON payload (previously failed Express 4MB limit with HTTP 500)
    const photo950k = 'data:image/jpeg;base64,' + 'B'.repeat(950_000)
    const multi = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'LANDLORD',
        requirePhotos: true,
        roomId: roomAvailableB,
        title: `Căn hộ mini Bình Thạnh 5 ảnh chất lượng cao ${prefix}`,
        content: 'Kiểm thử tải 5 ảnh tổng dung lượng > 4MB, lưu nháp, xuất bản và hiển thị trên Marketplace.',
        price: 5200000,
        area: 30,
        location: '200 Điện Biên Phủ, Bình Thạnh, TP.HCM',
        photos: [photo950k, photo950k, photo950k, photo950k, photo950k],
      },
      landlordB.token
    )
    expect(multi.status).toBe(201)
    expect(multi.body.data.photos).toHaveLength(5)

    const linkRow = await prisma.listingRoomLink.findUnique({
      where: { roomId_postId: { roomId: roomAvailableB, postId: multi.body.data.id } },
    })
    expect(linkRow).not.toBeNull()

    const pub = await api(`/api/v1/posts/${multi.body.data.id}/publish`, 'POST', undefined, landlordB.token)
    expect(pub.status).toBe(200)

    // Verify published listing immediately appears in public Marketplace feed (/api/v1/posts)
    const marketFeed = await api(`/api/v1/posts?q=${encodeURIComponent(`5 ảnh chất lượng cao ${prefix}`)}`)
    expect(marketFeed.status).toBe(200)
    expect(marketFeed.body.data.items.map((p: any) => p.id)).toContain(multi.body.data.id)

    // Invalid coordinates return 400 INVALID_COORDINATES (never Prisma 500)
    const badCoord = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        title: `Tọa độ sai định dạng ${prefix}`,
        price: 4000000,
        location: 'Quận 7, TP.HCM',
        latitude: 'not-a-number',
      },
      landlordB.token
    )
    expect(badCoord.status).toBe(400)
    expect(badCoord.body.error.code).toBe('INVALID_COORDINATES')

    // ADMIN cannot bypass house ownership on 1-click sync (/api/v1/sync/rooms/:id/publish)
    const adminOneClick = await api(`/api/v1/sync/rooms/${roomAvailableB}/publish`, 'POST', {}, pureAdmin.token)
    expect(adminOneClick.status).toBe(403)
  })
})
