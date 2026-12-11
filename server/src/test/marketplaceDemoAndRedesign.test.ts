import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'
import { cleanHcmcDemoData, seedHcmcDemoData } from '../scripts/hcmcDemoSeed.js'
import { DEMO_EMAIL_DOMAIN } from '../utils/demoMode.js'

const prefix = `mpdemo-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let realLandlord: Acct
let realSeeker: Acct
let realHouseId = 0
let realRoomId = 0
let realPostId = 0

async function createAccount(name: string, role: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `Real ${name}`,
      roles: role,
      passwordHash: 'fixture-unused',
      status: 'ACTIVE',
    },
  })
  return {
    ...user,
    token: jwt.sign(
      { id: user.id, email: user.email, roles: [role], tokenVersion: user.tokenVersion, jti: randomUUID() },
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

describe('Marketplace Redesign & 300 HCMC Demo Rooms (Idempotency, District/2025-Ward Filters, Related Posts, Production Gating & Safe Cleanup)', () => {
  const origDemoEnv = process.env.ENABLE_DEMO_DATA
  const origNodeEnv = process.env.NODE_ENV

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'marketplace-demo-test-secret-32chars!!'
    process.env.ENABLE_DEMO_DATA = 'true'

    await cleanHcmcDemoData(prisma)

    realLandlord = await createAccount('landlord', 'LANDLORD')
    realSeeker = await createAccount('seeker', 'SEEKER')

    const house = await prisma.house.create({
      data: {
        ownerId: realLandlord.id,
        name: `Khu nhà Thật ${prefix}`,
        address: '120 Nguyễn Thị Thập, Phường Bình Thuận, Quận 7, TP.HCM',
        latitude: 10.7365,
        longitude: 106.7212,
        status: 'ACTIVE',
        isDemo: false,
      },
    })
    realHouseId = house.id

    const room = await prisma.room.create({
      data: {
        houseId: realHouseId,
        roomNumber: 'REAL-101',
        monthlyRent: 4500000,
        area: 26,
        capacity: 2,
        status: 'AVAILABLE',
        isHidden: false,
      },
    })
    realRoomId = room.id

    const post = await prisma.post.create({
      data: {
        authorId: realLandlord.id,
        roomId: realRoomId,
        type: 'FOR_RENT',
        isDemo: false,
        title: `Phòng thật chính chủ Quận 7 ${prefix}`,
        content: 'Phòng thật do chủ trọ tạo trước khi chạy seed demo.',
        price: 4500000,
        depositAmount: 4500000,
        minLeaseMonths: 6,
        noticeDays: 30,
        area: 26,
        location: 'Phường Bình Thuận, Quận 7, TP.HCM',
        latitude: 10.7365,
        longitude: 106.7212,
        blurLocation: true,
        roomType: 'Studio',
        amenities: ['Máy lạnh', 'Wi-Fi', 'Ban công'],
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
    })
    realPostId = post.id

    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address() as { port: number }
    base = `http://127.0.0.1:${addr.port}`
  }, 60_000)

  afterAll(async () => {
    process.env.ENABLE_DEMO_DATA = origDemoEnv
    process.env.NODE_ENV = origNodeEnv
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    await cleanHcmcDemoData(prisma)
    if (realPostId) await prisma.post.deleteMany({ where: { id: realPostId } })
    if (realRoomId) await prisma.room.deleteMany({ where: { id: realRoomId } })
    if (realHouseId) await prisma.house.deleteMany({ where: { id: realHouseId } })
    if (realLandlord || realSeeker) {
      await prisma.user.deleteMany({
        where: { id: { in: [realLandlord?.id, realSeeker?.id].filter(Boolean) as number[] } },
      })
    }
  }, 60_000)

  it('seeds 300 diverse HCMC demo rooms & posts idempotently without fake contracts/invoices/phones/verifications', async () => {
    const firstRun = await seedHcmcDemoData(prisma)
    expect(firstRun.totalDemoRooms).toBe(300)
    expect(firstRun.totalDemoPosts).toBe(300)
    expect(Object.keys(firstRun.byArea)).toHaveLength(22)
    for (const [areaName, count] of Object.entries(firstRun.byArea)) {
      expect(count, `Area ${areaName} must have demo rooms`).toBeGreaterThanOrEqual(9)
    }

    // Re-running seed must be 100% idempotent (zero duplicates)
    const secondRun = await seedHcmcDemoData(prisma)
    expect(secondRun.totalDemoRooms).toBe(300)
    expect(secondRun.totalDemoPosts).toBe(300)
    expect(secondRun.totalDemoHouses).toBe(firstRun.totalDemoHouses)

    // Safety invariants on demo records
    const [demoUsersWithPhone, fakeVerifiedDemoPosts, demoContracts, demoInvoices, demoPayments] = await Promise.all([
      prisma.user.count({ where: { email: { endsWith: DEMO_EMAIL_DOMAIN }, phone: { not: null } } }),
      prisma.post.count({ where: { isDemo: true, moderatedBy: { not: null } } }),
      prisma.contract.count({ where: { room: { house: { isDemo: true } } } }),
      prisma.invoice.count({ where: { contract: { room: { house: { isDemo: true } } } } }),
      prisma.payment.count({ where: { invoice: { contract: { room: { house: { isDemo: true } } } } } }),
    ])
    expect(demoUsersWithPhone).toBe(0)
    expect(fakeVerifiedDemoPosts).toBe(0)
    expect(demoContracts).toBe(0)
    expect(demoInvoices).toBe(0)
    expect(demoPayments).toBe(0)

    // Pre-existing real post & room remain untouched
    const realPostStillThere = await prisma.post.findUnique({ where: { id: realPostId } })
    expect(realPostStillThere?.isDemo).toBe(false)
    expect(realPostStillThere?.title).toContain(prefix)
  }, 60_000)

  it('serves live counts for all 22 HCMC areas and filters accurately by legacy district, TP Thủ Đức, 2025 ward, price, and area', async () => {
    const distRes = await api('/api/v1/posts/districts')
    expect(distRes.status).toBe(200)
    expect(distRes.body.data.demoMode).toBe(true)
    expect(distRes.body.data.areas).toHaveLength(22)
    expect(distRes.body.data.totalDemoListings).toBe(300)
    expect(distRes.body.data.totalRealListings).toBeGreaterThanOrEqual(1)

    // Quận 1 filter must NOT leak Quận 10, Quận 11, or Quận 12
    const q1Res = await api(`/api/v1/posts?region=${encodeURIComponent('Quận 1')}&limit=30`)
    expect(q1Res.status).toBe(200)
    expect(q1Res.body.data.items.length).toBeGreaterThanOrEqual(15)
    for (const item of q1Res.body.data.items) {
      expect(item.location).not.toMatch(/Quận 10|Quận 11|Quận 12/)
    }

    // TP Thủ Đức filter covers Quận 2 / Quận 9 / Thủ Đức cũ
    const tdRes = await api(`/api/v1/posts?region=${encodeURIComponent('TP Thủ Đức')}&limit=30`)
    expect(tdRes.status).toBe(200)
    expect(tdRes.body.data.total).toBeGreaterThanOrEqual(24)

    // 2025-2026 administrative ward search works directly
    const wardRes = await api(`/api/v1/posts?region=${encodeURIComponent('Phường Tân Hưng')}&limit=20`)
    expect(wardRes.status).toBe(200)
    expect(wardRes.body.data.items.length).toBeGreaterThan(0)
    expect(wardRes.body.data.items.every((p: any) => p.location.includes('Phường Tân Hưng'))).toBe(true)

    // Price & area filter + sort price_asc + pagination
    const filteredRes = await api(
      '/api/v1/posts?minPrice=2000000&maxPrice=5000000&minArea=18&maxArea=32&roomStatus=AVAILABLE&sort=price_asc&page=1&limit=12'
    )
    expect(filteredRes.status).toBe(200)
    expect(filteredRes.body.data.items.length).toBeGreaterThan(0)
    expect(filteredRes.body.data.totalPages).toBeGreaterThanOrEqual(1)
    let prevPrice = 0
    for (const item of filteredRes.body.data.items) {
      expect(item.price).toBeGreaterThanOrEqual(2_000_000)
      expect(item.price).toBeLessThanOrEqual(5_000_000)
      expect(item.area).toBeGreaterThanOrEqual(18)
      expect(item.area).toBeLessThanOrEqual(32)
      expect(item.price).toBeGreaterThanOrEqual(prevPrice)
      prevPrice = item.price
    }
  })

  it('returns same-area related listings, similar-price listings, TrueRent breakdown, and isolates demo chat from real users', async () => {
    const sampleDemo = await prisma.post.findFirstOrThrow({
      where: { isDemo: true, location: { contains: 'Quận 7' } },
      select: { id: true, price: true },
    })

    const relRes = await api(`/api/v1/posts/${sampleDemo.id}/related`)
    expect(relRes.status).toBe(200)
    expect(relRes.body.data.areaName).toBe('Quận 7')
    expect(relRes.body.data.sameArea.length).toBeGreaterThan(0)
    expect(relRes.body.data.sameArea.every((p: any) => p.id !== sampleDemo.id)).toBe(true)
    expect(relRes.body.data.similarPrice.length).toBeGreaterThan(0)
    const basePrice = Number(sampleDemo.price)
    for (const sim of relRes.body.data.similarPrice) {
      expect(sim.id).not.toBe(sampleDemo.id)
      expect(sim.price).toBeGreaterThanOrEqual(Math.round(basePrice * 0.75))
      expect(sim.price).toBeLessThanOrEqual(Math.round(basePrice * 1.25))
    }

    // TrueRent works out of the box on demo listings using configured house utility rates & service fees
    const trRes = await api(`/api/v1/posts/${sampleDemo.id}/truerent`)
    expect(trRes.status).toBe(200)
    expect(trRes.body.data.isEstimateOnly).toBe(true)
    expect(trRes.body.data.totals.recurringMonthlyTotal).toBeGreaterThan(basePrice)

    // Demo chat stays strictly inside sandbox @demo.tromate.local landlord, never contacting realLandlord
    const chatRes = await api('/api/v1/chat/conversations', 'POST', { postId: sampleDemo.id }, realSeeker.token)
    expect([200, 201]).toContain(chatRes.status)
    expect(chatRes.body.data.isDemoConversation).toBe(true)
    expect(chatRes.body.data.ownerId).not.toBe(realLandlord.id)

    await api(
      `/api/v1/chat/conversations/${chatRes.body.data.id}/messages`,
      'POST',
      { content: 'Tin nhắn thử nghiệm trên phòng DEMO' },
      realSeeker.token
    )

    const realLandlordInbox = await api('/api/v1/chat/conversations', 'GET', undefined, realLandlord.token)
    expect(realLandlordInbox.status).toBe(200)
    expect(realLandlordInbox.body.data.items).toHaveLength(0)

    // Real landlord eligible rooms dropdown never contains demo rooms
    const eligibleRes = await api('/api/v1/posts/eligible-rooms', 'GET', undefined, realLandlord.token)
    expect(eligibleRes.status).toBe(200)
    expect(eligibleRes.body.data.items.every((r: any) => !String(r.roomNumber).startsWith('DEMO-'))).toBe(true)
  })

  it('hides 100% of demo listings when ENABLE_DEMO_DATA=false or NODE_ENV=production while keeping real listings visible', async () => {
    const sampleDemo = await prisma.post.findFirstOrThrow({ where: { isDemo: true }, select: { id: true } })

    process.env.ENABLE_DEMO_DATA = 'false'
    try {
      const feedOff = await api('/api/v1/posts?limit=50')
      expect(feedOff.status).toBe(200)
      expect(feedOff.body.data.demoMode).toBe(false)
      expect(feedOff.body.data.items.some((p: any) => p.isDemo)).toBe(false)
      expect(feedOff.body.data.items.some((p: any) => p.id === realPostId)).toBe(true)

      const detailDemoOff = await api(`/api/v1/posts/${sampleDemo.id}`)
      expect(detailDemoOff.status).toBe(404)

      const detailRealOff = await api(`/api/v1/posts/${realPostId}`)
      expect(detailRealOff.status).toBe(200)

      const distOff = await api('/api/v1/posts/districts')
      expect(distOff.status).toBe(200)
      expect(distOff.body.data.demoMode).toBe(false)
      expect(distOff.body.data.totalDemoListings).toBe(0)
      expect(distOff.body.data.totalRealListings).toBeGreaterThanOrEqual(1)
    } finally {
      delete process.env.ENABLE_DEMO_DATA
    }

    // Also verify default NODE_ENV=production behavior when ENABLE_DEMO_DATA is unset
    process.env.NODE_ENV = 'production'
    try {
      const prodFeed = await api('/api/v1/posts?limit=50')
      expect(prodFeed.status).toBe(200)
      expect(prodFeed.body.data.demoMode).toBe(false)
      expect(prodFeed.body.data.items.some((p: any) => p.isDemo)).toBe(false)
    } finally {
      process.env.NODE_ENV = origNodeEnv
      process.env.ENABLE_DEMO_DATA = 'true'
    }
  })

  it('cleans ONLY demo records via cleanHcmcDemoData while preserving 100% of real data', async () => {
    const cleaned = await cleanHcmcDemoData(prisma)
    expect(cleaned.deletedPosts).toBe(300)
    expect(cleaned.deletedHouses).toBe(54)
    expect(cleaned.deletedUsers).toBe(6)

    const [remainingDemoPosts, remainingDemoHouses, remainingRealPost, remainingRealRoom] = await Promise.all([
      prisma.post.count({ where: { isDemo: true } }),
      prisma.house.count({ where: { isDemo: true } }),
      prisma.post.findUnique({ where: { id: realPostId } }),
      prisma.room.findUnique({ where: { id: realRoomId } }),
    ])
    expect(remainingDemoPosts).toBe(0)
    expect(remainingDemoHouses).toBe(0)
    expect(remainingRealPost?.id).toBe(realPostId)
    expect(remainingRealRoom?.id).toBe(realRoomId)
  }, 60_000)
})
