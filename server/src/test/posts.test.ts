import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `sp9-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let landlord: Acct
let otherLandlord: Acct
let ctv: Acct
let tenant: Acct
let admin: Acct

let houseId = 0
let availableRoomId = 0
let hiddenRoomId = 0
let occupiedRoomId = 0

async function createAccount(name: string, role: string, phone?: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      phone: phone ?? null,
      fullName: `User ${name}`,
      roles: role,
      passwordHash: 'fixture-unused',
      status: 'ACTIVE',
    },
  })
  return {
    ...user,
    token: jwt.sign(
      { id: user.id, email: user.email, roles: [role], tokenVersion: user.tokenVersion },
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
  const json = (await res.json().catch(() => ({}))) as any
  return { status: res.status, body: json }
}

describe('Sprint 09 — Marketplace Posts & Social API (US-081..US-090)', () => {
  beforeAll(async () => {
    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address()
    const port = typeof addr === 'object' && addr ? addr.port : 0
    base = `http://127.0.0.1:${port}`

    landlord = await createAccount('landlord', 'LANDLORD', `091${String(Date.now()).slice(-7)}`)
    otherLandlord = await createAccount('other', 'LANDLORD')
    ctv = await createAccount('ctv', 'CTV')
    tenant = await createAccount('tenant', 'TENANT')
    admin = await createAccount('admin', 'ADMIN')

    const house = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Nhà trọ ${prefix}`,
        address: '123 Nguyễn Văn Linh, Quận 7, TP.HCM',
        status: 'ACTIVE',
      },
    })
    houseId = house.id

    await prisma.houseCollaborator.create({
      data: { userId: ctv.id, houseId },
    })

    availableRoomId = (
      await prisma.room.create({
        data: {
          houseId,
          roomNumber: 'P101',
          monthlyRent: 4500000,
          area: 28,
          capacity: 2,
          status: 'AVAILABLE',
          isHidden: false,
        },
      })
    ).id

    hiddenRoomId = (
      await prisma.room.create({
        data: {
          houseId,
          roomNumber: 'P102',
          monthlyRent: 3800000,
          area: 22,
          status: 'AVAILABLE',
          isHidden: true,
        },
      })
    ).id

    occupiedRoomId = (
      await prisma.room.create({
        data: {
          houseId,
          roomNumber: 'P103',
          monthlyRent: 5000000,
          area: 30,
          status: 'OCCUPIED',
          isHidden: false,
        },
      })
    ).id
  })

  afterAll(async () => {
    const userIds = [landlord.id, otherLandlord.id, ctv.id, tenant.id, admin.id]
    await prisma.post.deleteMany({ where: { authorId: { in: userIds } } })
    await prisma.houseCollaborator.deleteMany({ where: { houseId } })
    await prisma.room.deleteMany({ where: { houseId } })
    await prisma.house.deleteMany({ where: { id: houseId } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('US-081: creates FOR_RENT post in DRAFT, validates title/price/location/photos, enforces room & CTV rules', async () => {
    const badPhoto = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        title: 'Phòng đẹp Quận 7 có ban công',
        price: 4500000,
        location: 'Quận 7, TP.HCM',
        photos: ['javascript:alert(1)'],
      },
      landlord.token
    )
    expect(badPhoto.status).toBe(400)
    expect(badPhoto.body.error.code).toBe('INVALID_PHOTO_FORMAT')

    const noPrice = await api(
      '/api/v1/posts',
      'POST',
      { type: 'FOR_RENT', title: 'Phòng thiếu giá thuê', location: 'Quận 7' },
      landlord.token
    )
    expect(noPrice.status).toBe(400)

    const hiddenRes = await api(
      '/api/v1/posts',
      'POST',
      { type: 'FOR_RENT', title: 'Đăng thử phòng ẩn', roomId: hiddenRoomId },
      landlord.token
    )
    expect(hiddenRes.status).toBe(400)
    expect(hiddenRes.body.error.code).toBe('ROOM_HIDDEN')

    const occRes = await api(
      '/api/v1/posts',
      'POST',
      { type: 'FOR_RENT', title: 'Đăng thử phòng đã thuê', roomId: occupiedRoomId },
      landlord.token
    )
    expect(occRes.status).toBe(400)
    expect(occRes.body.error.code).toBe('ROOM_NOT_AVAILABLE')

    const unauthRoom = await api(
      '/api/v1/posts',
      'POST',
      { type: 'FOR_RENT', title: 'Đăng lén phòng người khác', roomId: availableRoomId },
      otherLandlord.token
    )
    expect(unauthRoom.status).toBe(403)

    const ctvCreate = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        title: `Phòng Studio P101 ${prefix}`,
        content: 'Phòng mới xây, đầy đủ nội thất cơ bản.',
        roomId: availableRoomId,
        roomType: 'Studio',
        photos: ['/images/cat-mini-apt.jpg'],
        amenities: ['Máy lạnh', 'Wi-Fi'],
      },
      ctv.token
    )
    expect(ctvCreate.status).toBe(201)
    expect(ctvCreate.body.data.status).toBe('DRAFT')
    expect(ctvCreate.body.data.price).toBe(4500000)
    // Strict privacy: never expose email or phone
    expect(ctvCreate.body.data.author.email).toBeUndefined()
    expect(ctvCreate.body.data.author.phone).toBeUndefined()
  })

  it('US-082, US-083 & US-084: ROOMMATE with report, REVIEW with moderation, author-only edit preserving moderationStatus', async () => {
    const badRoommate = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'ROOMMATE',
        title: 'Tìm bạn ở ghép Bình Thạnh',
        content: 'Phòng sạch sẽ, giờ giấc tự do, gần trường đại học.',
        location: 'Bình Thạnh, TP.HCM',
      },
      tenant.token
    )
    expect(badRoommate.status).toBe(400)
    expect(badRoommate.body.error.code).toBe('SHARE_SCOPE_REQUIRED')

    const rmRes = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'ROOMMATE',
        title: `Tìm bạn nữ ở ghép Bình Thạnh ${prefix}`,
        content: 'Phòng 28m2 có gác, chia đôi tiền phòng và điện nước.',
        location: 'Bình Thạnh, TP.HCM',
        price: 2200000,
        shareScope: 'Chia 50/50 tiền phòng, điện nước theo công tơ',
      },
      tenant.token
    )
    expect(rmRes.status).toBe(201)
    const rmId = rmRes.body.data.id

    const pubRm = await api(`/api/v1/posts/${rmId}/publish`, 'POST', undefined, tenant.token)
    expect(pubRm.status).toBe(200)

    const rep1 = await api(
      `/api/v1/posts/${rmId}/report`,
      'POST',
      { reason: 'Thông tin chưa rõ ràng', detail: 'Cần bổ sung ảnh thực tế' },
      landlord.token
    )
    expect(rep1.status).toBe(201)

    const rep2 = await api(
      `/api/v1/posts/${rmId}/report`,
      'POST',
      { reason: 'Trùng lặp' },
      landlord.token
    )
    expect(rep2.status).toBe(409)

    // US-083: REVIEW starts PENDING_REVIEW
    const revRes = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'REVIEW',
        title: `Review khu trọ Thủ Đức ${prefix}`,
        content: 'Khu trọ yên tĩnh, bảo vệ 24/7, điện nước tính đúng giá thỏa thuận.',
        location: 'Thủ Đức, TP.HCM',
        rating: 5,
      },
      tenant.token
    )
    expect(revRes.status).toBe(201)
    expect(revRes.body.data.moderationStatus).toBe('PENDING_REVIEW')
    const revId = revRes.body.data.id

    await api(`/api/v1/posts/${revId}/publish`, 'POST', undefined, tenant.token)
    const feedBefore = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}&type=REVIEW`)
    expect(feedBefore.body.data.items.some((p: any) => p.id === revId)).toBe(false)

    // Non-admin cannot moderate
    const nonAdminMod = await api(
      `/api/v1/posts/${revId}/moderate`,
      'POST',
      { moderationStatus: 'APPROVED' },
      landlord.token
    )
    expect(nonAdminMod.status).toBe(403)

    // Admin approves REVIEW -> now public
    const adminMod = await api(
      `/api/v1/posts/${revId}/moderate`,
      'POST',
      { moderationStatus: 'APPROVED' },
      admin.token
    )
    expect(adminMod.status).toBe(200)

    const feedAfter = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}&type=REVIEW`)
    expect(feedAfter.body.data.items.some((p: any) => p.id === revId)).toBe(true)

    // US-084: Only author can edit; preserves moderationStatus
    const editOther = await api(
      `/api/v1/posts/${revId}`,
      'PATCH',
      { title: 'Cố sửa bài người khác' },
      landlord.token
    )
    expect(editOther.status).toBe(403)

    const editOwn = await api(
      `/api/v1/posts/${revId}`,
      'PATCH',
      { title: `Review khu trọ Thủ Đức (đã cập nhật) ${prefix}` },
      tenant.token
    )
    expect(editOwn.status).toBe(200)
    expect(editOwn.body.data.moderationStatus).toBe('APPROVED')
  })

  it('US-085, US-086, US-087: cursor pagination without duplicates, price/location filters, hide/close & rented-room exclusion', async () => {
    const createdIds: number[] = []
    for (const item of [
      { title: `Phòng Q7 Giá 3tr ${prefix}`, price: 3000000, area: 20, location: 'Quận 7, TP.HCM', roomId: availableRoomId },
      { title: `Phòng Q7 Giá 5tr ${prefix}`, price: 5000000, area: 32, location: 'Quận 7, TP.HCM' },
      { title: `Phòng Bình Thạnh 7tr ${prefix}`, price: 7000000, area: 40, location: 'Bình Thạnh, TP.HCM' },
    ]) {
      const c = await api(
        '/api/v1/posts',
        'POST',
        { type: 'FOR_RENT', ...item, photos: ['/images/hero-residence.jpg'] },
        landlord.token
      )
      expect(c.status).toBe(201)
      const pub = await api(`/api/v1/posts/${c.body.data.id}/publish`, 'POST', undefined, landlord.token)
      expect(pub.status).toBe(200)
      createdIds.push(c.body.data.id)
    }

    // US-087: Reject minPrice > maxPrice
    const badRange = await api('/api/v1/posts?minPrice=6000000&maxPrice=3000000')
    expect(badRange.status).toBe(400)
    expect(badRange.body.error.code).toBe('INVALID_PRICE_RANGE')

    // US-087: Price + location filter
    const filtered = await api(
      `/api/v1/posts?q=${encodeURIComponent(prefix)}&location=${encodeURIComponent('Quận 7')}&minPrice=3000000&maxPrice=5500000`
    )
    expect(filtered.status).toBe(200)
    expect(filtered.body.data.items.length).toBe(2)

    // US-086: Cursor pagination with limit=2 never repeats items
    const p1 = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}&type=FOR_RENT&limit=2`)
    expect(p1.status).toBe(200)
    expect(p1.body.data.items.length).toBe(2)
    expect(p1.body.data.hasMore).toBe(true)

    const p2 = await api(
      `/api/v1/posts?q=${encodeURIComponent(prefix)}&type=FOR_RENT&limit=2&cursor=${p1.body.data.nextCursor}`
    )
    expect(p2.status).toBe(200)
    const ids1 = new Set(p1.body.data.items.map((x: any) => x.id))
    for (const item of p2.body.data.items) {
      expect(ids1.has(item.id)).toBe(false)
    }

    // Rented room automatically excluded from public feed
    await prisma.room.update({ where: { id: availableRoomId }, data: { status: 'OCCUPIED' } })
    const afterRented = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}&type=FOR_RENT`)
    expect(afterRented.body.data.items.some((x: any) => x.id === createdIds[0])).toBe(false)
    await prisma.room.update({ where: { id: availableRoomId }, data: { status: 'AVAILABLE' } })

    // US-085: Hide post removes from public feed, keeps in author's /mine
    const hid = await api(`/api/v1/posts/${createdIds[1]}/hide`, 'POST', undefined, landlord.token)
    expect(hid.status).toBe(200)

    const afterHide = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}&type=FOR_RENT`)
    expect(afterHide.body.data.items.some((x: any) => x.id === createdIds[1])).toBe(false)

    const mine = await api('/api/v1/posts/mine', 'GET', undefined, landlord.token)
    expect(mine.body.data.items.some((x: any) => x.id === createdIds[1] && x.status === 'HIDDEN')).toBe(true)
  })

  it('US-088, US-089, US-090: unique like/save, private saved list, nested comments with XSS stripping & author management', async () => {
    const createRes = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        title: `Phòng tương tác xã hội ${prefix}`,
        price: 4200000,
        location: 'Quận 3, TP.HCM',
      },
      landlord.token
    )
    const postId = createRes.body.data.id
    await api(`/api/v1/posts/${postId}/publish`, 'POST', undefined, landlord.token)

    // US-088: Like & unlike toggle
    const l1 = await api(`/api/v1/posts/${postId}/like`, 'POST', undefined, tenant.token)
    expect(l1.status).toBe(200)
    expect(l1.body.data).toEqual({ postId, liked: true, likesCount: 1 })

    const l2 = await api(`/api/v1/posts/${postId}/like`, 'POST', undefined, tenant.token)
    expect(l2.body.data).toEqual({ postId, liked: false, likesCount: 0 })

    // US-089: Save unique & private
    const s1 = await api(`/api/v1/posts/${postId}/save`, 'POST', undefined, tenant.token)
    expect(s1.status).toBe(200)
    expect(s1.body.data.saved).toBe(true)

    const tenantSaved = await api('/api/v1/posts/saved', 'GET', undefined, tenant.token)
    expect(tenantSaved.body.data.items.some((p: any) => p.id === postId)).toBe(true)

    const otherSaved = await api('/api/v1/posts/saved', 'GET', undefined, otherLandlord.token)
    expect(otherSaved.body.data.items.some((p: any) => p.id === postId)).toBe(false)

    // US-090: XSS stripped on comment, nested reply validated, author can edit & delete
    const c1 = await api(
      `/api/v1/posts/${postId}/comments`,
      'POST',
      { content: '<script>alert("xss")</script>Phòng này còn trống không ạ?' },
      tenant.token
    )
    expect(c1.status).toBe(201)
    expect(c1.body.data.content).toBe('Phòng này còn trống không ạ?')
    const commentId = c1.body.data.id

    const reply = await api(
      `/api/v1/posts/${postId}/comments`,
      'POST',
      { content: 'Còn trống bạn nhé!', parentId: commentId },
      landlord.token
    )
    expect(reply.status).toBe(201)
    expect(reply.body.data.parentId).toBe(commentId)

    const badParent = await api(
      `/api/v1/posts/${postId}/comments`,
      'POST',
      { content: 'Test invalid parent', parentId: 9999999 },
      tenant.token
    )
    expect(badParent.status).toBe(400)

    const editOther = await api(
      `/api/v1/posts/comments/${commentId}`,
      'PATCH',
      { content: 'Sửa trái phép' },
      otherLandlord.token
    )
    expect(editOther.status).toBe(403)

    const edited = await api(
      `/api/v1/posts/comments/${commentId}`,
      'PATCH',
      { content: 'Phòng này còn trống tháng sau không ạ?' },
      tenant.token
    )
    expect(edited.status).toBe(200)
    expect(edited.body.data.content).toBe('Phòng này còn trống tháng sau không ạ?')

    const del = await api(`/api/v1/posts/comments/${commentId}`, 'DELETE', undefined, tenant.token)
    expect(del.status).toBe(200)
    expect(del.body.data.deleted).toBe(true)
  })
})
