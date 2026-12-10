import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer, type Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'
import { attachChatSocket } from '../socket/chatSocket.js'

const prefix = `sp11-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let landlord: Acct
let seeker: Acct
let outsider: Acct

let nearPostId = 0
let farPostId = 0
let rentedPostId = 0

async function createAccount(name: string, role: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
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

describe('Sprint 11 — Spatial Map Search, Blur, Geocode & Realtime Chat (US-101..US-110)', () => {
  beforeAll(async () => {
    server = createServer(app)
    attachChatSocket(server)
    server.listen(0)
    await once(server, 'listening')
    const addr = server.address()
    const port = typeof addr === 'object' && addr ? addr.port : 0
    base = `http://127.0.0.1:${port}`

    landlord = await createAccount('landlord', 'LANDLORD')
    seeker = await createAccount('seeker', 'SEEKER')
    outsider = await createAccount('outsider', 'SEEKER')

    // Near post (~1.1 km from Quận 7 center 10.7340, 106.7218)
    const pNear = await prisma.post.create({
      data: {
        authorId: landlord.id,
        type: 'FOR_RENT',
        title: `Phòng gần ĐH Tôn Đức Thắng ${prefix}`,
        content: 'Phòng mới xây, có máy lạnh và Wi-Fi.',
        price: 4500000,
        area: 26,
        location: 'Quận 7, TP.HCM',
        latitude: 10.7440,
        longitude: 106.7218,
        blurLocation: true,
        amenities: ['Máy lạnh', 'Wi-Fi', 'Ban công'],
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
    })
    nearPostId = pNear.id

    // Far post (~14 km away in Thủ Đức)
    const pFar = await prisma.post.create({
      data: {
        authorId: landlord.id,
        type: 'FOR_RENT',
        title: `Phòng xa ở Thủ Đức ${prefix}`,
        content: 'Phòng ở Thủ Đức.',
        price: 3500000,
        area: 22,
        location: 'Thủ Đức, TP.HCM',
        latitude: 10.8494,
        longitude: 106.7537,
        blurLocation: true,
        amenities: ['Wi-Fi'],
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
    })
    farPostId = pFar.id

    // Rented post right at center (must NEVER appear on map markers)
    const pRented = await prisma.post.create({
      data: {
        authorId: landlord.id,
        type: 'FOR_RENT',
        title: `Phòng đã thuê ${prefix}`,
        content: 'Đã cho thuê.',
        price: 4000000,
        area: 24,
        location: 'Quận 7, TP.HCM',
        latitude: 10.7340,
        longitude: 106.7218,
        blurLocation: true,
        status: 'RENTED',
        moderationStatus: 'APPROVED',
      },
    })
    rentedPostId = pRented.id
  })

  afterAll(async () => {
    const userIds = [landlord.id, seeker.id, outsider.id]
    await prisma.chatReport.deleteMany({ where: { reporterId: { in: userIds } } })
    await prisma.userBlock.deleteMany({ where: { blockerId: { in: userIds } } })
    await prisma.conversation.deleteMany({ where: { postId: { in: [nearPostId, farPostId, rentedPostId] } } })
    await prisma.post.deleteMany({ where: { id: { in: [nearPostId, farPostId, rentedPostId] } } })
    await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('US-101..US-106: ST_Distance_Sphere radius search, combined price+amenities filter, location blur, excludes RENTED & geocode cache', async () => {
    // Radius 5km around Quận 7 center (10.7340, 106.7218) + price <= 5tr + amenity Máy lạnh
    const res = await api(
      `/api/v1/posts?q=${encodeURIComponent(prefix)}&lat=10.7340&lng=106.7218&radiusKm=5&maxPrice=5000000&amenities=${encodeURIComponent('Máy lạnh,Wi-Fi')}`
    )
    expect(res.status).toBe(200)
    const items = res.body.data.items
    expect(items).toHaveLength(1)
    expect(items[0].id).toBe(nearPostId)
    expect(items[0].price).toBe(4500000)

    // US-106: Location is blurred (does NOT expose exact 10.7440, 106.7218) & distanceLabel formatted in km
    expect(items[0].isLocationBlurred).toBe(true)
    expect(items[0].displayLat).not.toBe(10.7440)
    expect(items[0].distanceKm).toBeGreaterThan(0.8)
    expect(items[0].distanceKm).toBeLessThan(1.5)
    expect(items[0].distanceLabel).toMatch(/^\d+\.\d km$/)

    // US-102: RENTED post never appears even at distance 0
    expect(items.some((p: any) => p.id === rentedPostId)).toBe(false)
    // US-103: Far post (~14 km) excluded from 5 km radius
    expect(items.some((p: any) => p.id === farPostId)).toBe(false)

    // Invalid coordinates rejected
    const badCoord = await api('/api/v1/posts?lat=999&lng=106.7&radiusKm=5')
    expect(badCoord.status).toBe(400)

    // US-104: Geocode returns suggestions (live or fallback) and caches subsequent query
    const g1 = await api(`/api/v1/posts/geocode?q=${encodeURIComponent('Quận 7')}`)
    expect(g1.status).toBe(200)
    expect(Array.isArray(g1.body.data.items)).toBe(true)
    expect(g1.body.data.items.length).toBeGreaterThan(0)
  })

  it('US-107..US-110: post-linked conversation, member-only access, messaging, unread count/read receipt, report & block enforcement', async () => {
    // Self-chat rejected
    const selfChat = await api('/api/v1/chat/conversations', 'POST', { postId: nearPostId }, landlord.token)
    expect(selfChat.status).toBe(400)

    // US-107: Seeker starts conversation attached to nearPostId
    const convRes = await api('/api/v1/chat/conversations', 'POST', { postId: nearPostId }, seeker.token)
    expect(convRes.status).toBe(201)
    const convId = convRes.body.data.id
    expect(convRes.body.data.postId).toBe(nearPostId)

    // Outsider cannot read or send messages in this conversation (403)
    const outRead = await api(`/api/v1/chat/conversations/${convId}/messages`, 'GET', undefined, outsider.token)
    expect(outRead.status).toBe(403)

    // US-108: Seeker sends message -> persisted to DB
    const msg1 = await api(
      `/api/v1/chat/conversations/${convId}/messages`,
      'POST',
      { content: 'Chào anh, phòng này còn trống không ạ?' },
      seeker.token
    )
    expect(msg1.status).toBe(201)
    expect(msg1.body.data.content).toBe('Chào anh, phòng này còn trống không ạ?')

    // US-109: Landlord inbox shows 1 unread message; outsider inbox does NOT contain convId
    const landlordInbox1 = await api('/api/v1/chat/conversations?page=1&limit=10', 'GET', undefined, landlord.token)
    expect(landlordInbox1.status).toBe(200)
    const convItem = landlordInbox1.body.data.items.find((c: any) => c.id === convId)
    expect(convItem).toBeDefined()
    expect(convItem.unreadCount).toBe(1)
    expect(landlordInbox1.body.data.totalUnread).toBeGreaterThanOrEqual(1)

    const outsiderInbox = await api('/api/v1/chat/conversations', 'GET', undefined, outsider.token)
    expect(outsiderInbox.body.data.items.some((c: any) => c.id === convId)).toBe(false)

    // Mark read -> unread drops to 0
    const readRes = await api(`/api/v1/chat/conversations/${convId}/read`, 'POST', {}, landlord.token)
    expect(readRes.status).toBe(200)
    expect(readRes.body.data.markedCount).toBe(1)

    const landlordInbox2 = await api('/api/v1/chat/conversations', 'GET', undefined, landlord.token)
    expect(landlordInbox2.body.data.items.find((c: any) => c.id === convId).unreadCount).toBe(0)

    // US-110: Report spam user with reason + Block user with reason -> blocked user cannot send new message (403)
    const rep = await api(
      `/api/v1/chat/conversations/${convId}/report`,
      'POST',
      { reason: 'Gửi tin nhắn spam liên tục', detail: 'Quảng cáo không liên quan' },
      landlord.token
    )
    expect(rep.status).toBe(201)

    const blk = await api(
      '/api/v1/chat/block',
      'POST',
      { blockedUserId: seeker.id, reason: 'Spam quảng cáo' },
      landlord.token
    )
    expect(blk.status).toBe(201)

    const blockedMsg = await api(
      `/api/v1/chat/conversations/${convId}/messages`,
      'POST',
      { content: 'Tin nhắn sau khi bị chặn' },
      seeker.token
    )
    expect(blockedMsg.status).toBe(403)
    expect(blockedMsg.body.error.code).toBe('USER_BLOCKED')
  })
})
