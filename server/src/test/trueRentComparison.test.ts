import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import { Prisma } from '@prisma/client'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `cmp-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

let landlordId = 0
let houseAId = 0
let houseBId = 0
let post1Id = 0
let post2Id = 0
let post3Id = 0
let post4Id = 0
let reviewPostId = 0

async function api(path: string, method = 'GET', body?: unknown, token: string | null = null) {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const json: any = await res.json().catch(() => ({}))
  return { status: res.status, body: json }
}

describe('Checkpoint C — TrueRent Multi-Room Comparison (US-125)', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'truerent-compare-test-secret-32chars!'
    const landlord = await prisma.user.create({
      data: {
        email: `${prefix}-landlord@example.test`,
        fullName: `Landlord Compare ${prefix}`,
        roles: 'LANDLORD',
        passwordHash: 'fixture',
        status: 'ACTIVE',
      },
    })
    landlordId = landlord.id
    jwt.sign({ id: landlord.id, email: landlord.email, roles: ['LANDLORD'], tokenVersion: 0 }, process.env.JWT_SECRET!)

    const now = new Date()
    const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const future = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000)

    // House A: lower base rent (3.5M) but higher electric/water/service fees & 2-month deposit
    const hA = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Khu trọ A ${prefix}`,
        address: 'Quận 7, TP.HCM',
        status: 'ACTIVE',
      },
    })
    houseAId = hA.id
    await prisma.utilityRate.createMany({
      data: [
        { houseId: houseAId, type: 'ELECTRIC', price: new Prisma.Decimal('4200'), effectiveFrom: past },
        { houseId: houseAId, type: 'WATER', price: new Prisma.Decimal('25000'), billingMode: 'METERED', effectiveFrom: past },
      ],
    })
    await prisma.serviceFee.create({
      data: {
        houseId: houseAId,
        name: 'Phí quản lý & giữ xe',
        unit: 'ROOM',
        price: new Prisma.Decimal('350000'),
        effectiveFrom: past,
        effectiveTo: future,
      },
    })

    // House B: slightly higher base rent (3.8M) but state electric/water rates (3500/kWh, 100k/person), 0 service fees, 1-month deposit
    const hB = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Khu trọ B ${prefix}`,
        address: 'TP Thủ Đức, TP.HCM',
        status: 'ACTIVE',
      },
    })
    houseBId = hB.id
    await prisma.utilityRate.createMany({
      data: [
        { houseId: houseBId, type: 'ELECTRIC', price: new Prisma.Decimal('3500'), effectiveFrom: past },
        { houseId: houseBId, type: 'WATER', price: new Prisma.Decimal('100000'), billingMode: 'PER_PERSON', effectiveFrom: past },
      ],
    })

    const r1 = await prisma.room.create({
      data: { houseId: houseAId, roomNumber: 'C101', monthlyRent: 3500000, area: 20, capacity: 2, status: 'AVAILABLE' },
    })
    const r2 = await prisma.room.create({
      data: { houseId: houseBId, roomNumber: 'C201', monthlyRent: 3800000, area: 25, capacity: 2, status: 'AVAILABLE' },
    })

    post1Id = (
      await prisma.post.create({
        data: {
          authorId: landlord.id,
          roomId: r1.id,
          type: 'FOR_RENT',
          title: `Phòng A giá niêm yết thấp ${prefix}`,
          content: 'Phòng Quận 7.',
          price: new Prisma.Decimal('3500000'),
          depositAmount: new Prisma.Decimal('7000000'),
          minLeaseMonths: 12,
          noticeDays: 30,
          area: new Prisma.Decimal('20'),
          location: 'Quận 7, TP.HCM',
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
        },
      })
    ).id

    post2Id = (
      await prisma.post.create({
        data: {
          authorId: landlord.id,
          roomId: r2.id,
          type: 'FOR_RENT',
          title: `Phòng B tổng TrueRent tối ưu ${prefix}`,
          content: 'Phòng TP Thủ Đức.',
          price: new Prisma.Decimal('3800000'),
          depositAmount: new Prisma.Decimal('3800000'),
          minLeaseMonths: 6,
          noticeDays: 30,
          area: new Prisma.Decimal('25'),
          location: 'TP Thủ Đức, TP.HCM',
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
        },
      })
    ).id

    post3Id = (
      await prisma.post.create({
        data: {
          authorId: landlord.id,
          type: 'FOR_RENT',
          title: `Phòng C độc lập chưa công bố điện nước ${prefix}`,
          content: 'Tin độc lập.',
          price: new Prisma.Decimal('4000000'),
          area: new Prisma.Decimal('24'),
          location: 'Bình Thạnh, TP.HCM',
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
        },
      })
    ).id

    post4Id = (
      await prisma.post.create({
        data: {
          authorId: landlord.id,
          type: 'FOR_RENT',
          title: `Phòng D thứ 4 ${prefix}`,
          content: 'Kiểm thử giới hạn 3 phòng.',
          price: new Prisma.Decimal('4500000'),
          location: 'Quận 1, TP.HCM',
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
        },
      })
    ).id

    reviewPostId = (
      await prisma.post.create({
        data: {
          authorId: landlord.id,
          type: 'REVIEW',
          title: `Bài đánh giá khu trọ ${prefix}`,
          content: 'Bài review không dùng để so sánh giá thuê.',
          location: 'Quận 7, TP.HCM',
          rating: 5,
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
        },
      })
    ).id

    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address() as { port: number }
    base = `http://127.0.0.1:${addr.port}`
  })

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
    await prisma.post.deleteMany({ where: { authorId: landlordId } })
    await prisma.serviceFee.deleteMany({ where: { houseId: { in: [houseAId, houseBId] } } })
    await prisma.utilityRate.deleteMany({ where: { houseId: { in: [houseAId, houseBId] } } })
    await prisma.room.deleteMany({ where: { houseId: { in: [houseAId, houseBId] } } })
    await prisma.house.deleteMany({ where: { id: { in: [houseAId, houseBId] } } })
    await prisma.user.deleteMany({ where: { id: landlordId } })
  })

  it('1. compares up to 3 FOR_RENT rooms with exact TrueRent Decimal parity (rent, electric, water, fees, deposit, totals & lease terms)', async () => {
    // Usage: 120 kWh, 8 m3, 1 occupant, assumedElectricRate=4000, assumedWaterRate=20000 for undisclosed Room C
    const cmp = await api('/api/v1/posts/truerent/compare', 'POST', {
      postIds: [post1Id, post2Id, post3Id],
      electricKwh: 120,
      waterM3: 8,
      occupants: 1,
      assumedElectricRate: 4000,
      assumedWaterRate: 20000,
    })
    expect(cmp.status).toBe(200)
    expect(cmp.body.data.isEstimateOnly).toBe(true)
    expect(cmp.body.data.rooms).toHaveLength(3)

    const [rmA, rmB, rmC] = cmp.body.data.rooms
    // Room A: 3,500,000 + (120*4200 = 504,000) + (8*25000 = 200,000) + 350,000 = 4,554,000 recurring; + 7,000,000 deposit = 11,554,000 firstMonth
    expect(rmA.costs.monthlyRent).toBe(3500000)
    expect(rmA.costs.electricAmount).toBe(504000)
    expect(rmA.costs.waterAmount).toBe(200000)
    expect(rmA.costs.serviceFeesTotal).toBe(350000)
    expect(rmA.costs.recurringMonthlyTotal).toBe(4554000)
    expect(rmA.costs.firstMonthTotal).toBe(11554000)
    expect(rmA.leaseTerms.minLeaseMonths).toBe(12)

    // Room B: 3,800,000 + (120*3500 = 420,000) + (1*100,000 PER_PERSON = 100,000) + 0 = 4,320,000 recurring; + 3,800,000 deposit = 8,120,000 firstMonth
    expect(rmB.costs.monthlyRent).toBe(3800000)
    expect(rmB.costs.electricAmount).toBe(420000)
    expect(rmB.costs.waterAmount).toBe(100000)
    expect(rmB.costs.recurringMonthlyTotal).toBe(4320000)
    expect(rmB.costs.firstMonthTotal).toBe(8120000)

    // Verify exact parity with single-post /truerent/estimate (approved formula untouched)
    const singleB = await api(`/api/v1/posts/${post2Id}/truerent/estimate`, 'POST', {
      electricKwh: 120,
      waterM3: 8,
      occupants: 1,
    })
    expect(rmB.costs.recurringMonthlyTotal).toBe(singleB.body.data.totals.recurringMonthlyTotal)
    expect(rmB.costs.firstMonthTotal).toBe(singleB.body.data.totals.firstMonthTotal)

    // Room B wins both lowest recurring & lowest first-month despite higher base rent!
    expect(cmp.body.data.highlights.lowestRecurringPostId).toBe(post2Id)
    expect(cmp.body.data.highlights.lowestFirstMonthPostId).toBe(post2Id)

    // Room C uses SEEKER_ASSUMPTION and reports missing items clearly
    expect(rmC.costs.electricSource).toBe('SEEKER_ASSUMPTION')
    expect(rmC.disclosure.missingCount).toBeGreaterThan(0)
  })

  it('2. enforces max 3 rooms limit (400 COMPARE_LIMIT_EXCEEDED), rejects empty list, and rejects non-FOR_RENT posts', async () => {
    const empty = await api('/api/v1/posts/truerent/compare', 'POST', { postIds: [] })
    expect(empty.status).toBe(400)
    expect(empty.body.error.code).toBe('COMPARE_IDS_REQUIRED')

    const fourRooms = await api('/api/v1/posts/truerent/compare', 'POST', {
      postIds: [post1Id, post2Id, post3Id, post4Id],
    })
    expect(fourRooms.status).toBe(400)
    expect(fourRooms.body.error.code).toBe('COMPARE_LIMIT_EXCEEDED')

    const nonForRent = await api('/api/v1/posts/truerent/compare', 'POST', {
      postIds: [post1Id, reviewPostId],
    })
    expect(nonForRent.status).toBe(400)
    expect(nonForRent.body.error.code).toBe('COMPARE_ONLY_FOR_RENT')
  })
})
