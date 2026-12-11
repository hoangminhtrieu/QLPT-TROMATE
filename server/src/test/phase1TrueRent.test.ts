import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `p1tr-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let landlord: Acct
let ctv: Acct
let tenant: Acct
let seeker: Acct

let fullHouseId = 0
let fullRoomId = 0
let fullPostId = 0

let sparseHouseId = 0
let sparsePostId = 0

async function createAccount(name: string, role: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `Phase1 ${name}`,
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

describe('Phase 1 — TrueRent, Undisclosed Terms, Pre-Deposit Checklist & Contract-Post Sync (US-123, 124, 127, 129, 130)', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'phase1-truerent-test-secret-32chars!!'
    landlord = await createAccount('landlord', 'LANDLORD')
    ctv = await createAccount('ctv', 'COLLABORATOR')
    tenant = await createAccount('tenant', 'TENANT')
    seeker = await createAccount('seeker', 'SEEKER')

    // 1. Fully configured house (3 rooms, electric rate 3555, water METERED 15333, 3 service fees: ROOM, PERSON, HOUSE)
    const h1 = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Khu trọ Minh Bạch ${prefix}`,
        address: '88 Nguyễn Thị Thập, Quận 7, TP.HCM',
        bankCode: '970436',
        bankAccountNo: '9988776655',
        status: 'ACTIVE',
      },
    })
    fullHouseId = h1.id

    const r1 = await prisma.room.create({
      data: { houseId: fullHouseId, roomNumber: 'T101', monthlyRent: 3500000, area: 25, capacity: 2, status: 'AVAILABLE' },
    })
    await prisma.room.createMany({
      data: [
        { houseId: fullHouseId, roomNumber: 'T102', monthlyRent: 3500000, area: 25, capacity: 2, status: 'AVAILABLE' },
        { houseId: fullHouseId, roomNumber: 'T103', monthlyRent: 3500000, area: 25, capacity: 2, status: 'AVAILABLE' },
      ],
    })
    fullRoomId = r1.id

    await prisma.roomPhoto.create({
      data: {
        roomId: fullRoomId,
        contentType: 'image/png',
        content: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==', 'base64'),
        position: 1,
      },
    })

    await prisma.utilityRate.createMany({
      data: [
        { houseId: fullHouseId, type: 'ELECTRIC', price: '3555.00', effectiveFrom: new Date('2026-01-01') },
        { houseId: fullHouseId, type: 'WATER', price: '15333.00', billingMode: 'METERED', effectiveFrom: new Date('2026-01-01') },
      ],
    })
    await prisma.serviceFee.createMany({
      data: [
        { houseId: fullHouseId, name: 'Wi-Fi tốc độ cao', unit: 'ROOM', price: '100000.00', effectiveFrom: new Date('2026-01-01'), effectiveTo: new Date('2028-12-31') },
        { houseId: fullHouseId, name: 'Rác & gửi xe', unit: 'PERSON', price: '50000.00', effectiveFrom: new Date('2026-01-01'), effectiveTo: new Date('2028-12-31') },
        { houseId: fullHouseId, name: 'Đèn hành lang khu trọ', unit: 'HOUSE', price: '100000.00', effectiveFrom: new Date('2026-01-01'), effectiveTo: new Date('2028-12-31') },
      ],
    })

    // 2. Sparse house with NO utility rates, NO service fees, NO deposit/lease terms
    const h2 = await prisma.house.create({
      data: { ownerId: landlord.id, name: `Khu trọ Thiếu Thông Tin ${prefix}`, address: '12 Lê Văn Việt, Thủ Đức', status: 'ACTIVE' },
    })
    sparseHouseId = h2.id

    server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const addr = server.address()
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind port')
    base = `http://127.0.0.1:${addr.port}`
  })

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } })
    const uIds = users.map((u) => u.id)
    if (uIds.length > 0) {
      await prisma.notification.deleteMany({ where: { userId: { in: uIds } } })
      await prisma.listingRoomLink.deleteMany({ where: { room: { houseId: { in: [fullHouseId, sparseHouseId] } } } })
      await prisma.postPhoto.deleteMany({ where: { post: { authorId: { in: uIds } } } })
      await prisma.post.deleteMany({ where: { authorId: { in: uIds } } })
      await prisma.contract.deleteMany({ where: { landlordId: { in: uIds } } })
      await prisma.roomHandover.deleteMany({ where: { room: { houseId: { in: [fullHouseId, sparseHouseId] } } } })
      await prisma.serviceFee.deleteMany({ where: { houseId: { in: [fullHouseId, sparseHouseId] } } })
      await prisma.utilityRate.deleteMany({ where: { houseId: { in: [fullHouseId, sparseHouseId] } } })
      await prisma.roomPhoto.deleteMany({ where: { room: { houseId: { in: [fullHouseId, sparseHouseId] } } } })
      await prisma.room.deleteMany({ where: { houseId: { in: [fullHouseId, sparseHouseId] } } })
      await prisma.houseCollaborator.deleteMany({ where: { houseId: { in: [fullHouseId, sparseHouseId] } } })
      await prisma.house.deleteMany({ where: { id: { in: [fullHouseId, sparseHouseId] } } })
      await prisma.auditLog.deleteMany({ where: { userId: { in: uIds } } })
      await prisma.user.deleteMany({ where: { id: { in: uIds } } })
    }
    await prisma.$disconnect()
  })

  it('US-123 & US-124: calculates exact Decimal recurring & first-month totals from house rates without creating invoices or leaking secrets', async () => {
    // 1-Click Publish T101 with disclosed deposit, minLeaseMonths & noticeDays
    const pub = await api(
      `/api/v1/sync/rooms/${fullRoomId}/publish`,
      'POST',
      {
        title: `Phòng T101 minh bạch ${prefix}`,
        depositAmount: 7000000,
        minLeaseMonths: 6,
        noticeDays: 30,
      },
      landlord.token
    )
    expect(pub.status).toBe(201)
    fullPostId = pub.body.data.post.id

    const invBefore = await prisma.invoice.count()
    const payBefore = await prisma.payment.count()

    // Estimate for 81.25 kWh, 5.5 m3, 2 occupants:
    // Rent: 3,500,000
    // Electric: 81.25 * 3555 = 288,843.75 -> ROUND_HALF_UP = 288,844
    // Water: 5.5 * 15333 = 84,331.5 -> ROUND_HALF_UP = 84,332
    // Wi-Fi (ROOM): 100,000
    // Trash & parking (PERSON x 2): 100,000
    // Hallway lighting (HOUSE 100,000 / 3 rooms): 33,333.33 -> 33,333
    // Recurring monthly = 3,500,000 + 288,844 + 84,332 + 100,000 + 100,000 + 33,333 = 4,106,509
    // First-month total = 4,106,509 + 7,000,000 deposit = 11,106,509
    const est = await api(`/api/v1/posts/${fullPostId}/truerent/estimate`, 'POST', {
      electricKwh: 81.25,
      waterM3: 5.5,
      occupants: 2,
    })
    expect(est.status).toBe(200)
    const d = est.body.data
    expect(d.isEstimateOnly).toBe(true)
    expect(d.disclaimer).toContain('KHÔNG phải hóa đơn')
    expect(d.totals.recurringMonthlyTotal).toBe(4106509)
    expect(d.totals.moveInOneTimeTotal).toBe(7000000)
    expect(d.totals.firstMonthTotal).toBe(11106509)

    // Capacity exceeded warning when occupants = 3 > capacity (2)
    const overCap = await api(`/api/v1/posts/${fullPostId}/truerent/estimate`, 'POST', {
      electricKwh: 80,
      waterM3: 6,
      occupants: 3,
    })
    expect(overCap.status).toBe(200)
    expect(overCap.body.data.warnings.some((w: string) => w.includes('sức chứa tối đa'))).toBe(true)

    // Negative / invalid input rejected with 400
    const bad = await api(`/api/v1/posts/${fullPostId}/truerent/estimate`, 'POST', { electricKwh: -10 })
    expect(bad.status).toBe(400)

    // Zero invoices or payments created; zero bankAccountNo leaked
    expect(await prisma.invoice.count()).toBe(invBefore)
    expect(await prisma.payment.count()).toBe(payBefore)
    expect(JSON.stringify(d)).not.toContain('9988776655')

    // 100% disclosed on fullPostId
    expect(d.disclosure.missingCount).toBe(0)
    expect(d.disclosure.completenessPercent).toBe(100)
    expect(d.preDepositChecklist.every((item: any) => item.needsExtraAttention === false)).toBe(true)
  })

  it('US-129 & US-130: detects all undisclosed costs/terms, highlights pre-deposit checklist items, and tags seeker assumptions', async () => {
    const draft = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        title: `Phòng đăng thiếu điều khoản ${prefix}`,
        content: 'Phòng rộng gần trường học, liên hệ để hỏi chi tiết.',
        price: 2800000,
        location: '12 Lê Văn Việt, Thủ Đức',
      },
      landlord.token
    )
    expect(draft.status).toBe(201)
    sparsePostId = draft.body.data.id

    // Unpublished DRAFT post TrueRent endpoint must return 404 to anonymous seeker
    const anonDraft = await api(`/api/v1/posts/${sparsePostId}/truerent`)
    expect(anonDraft.status).toBe(404)

    const pub = await api(`/api/v1/posts/${sparsePostId}/publish`, 'POST', {}, landlord.token)
    expect(pub.status).toBe(200)

    const tr = await api(`/api/v1/posts/${sparsePostId}/truerent`)
    expect(tr.status).toBe(200)
    const missingKeys = tr.body.data.disclosure.missingItems.map((m: any) => m.key)
    expect(missingKeys).toEqual(
      expect.arrayContaining([
        'depositAmount',
        'electricRate',
        'waterRate',
        'serviceFees',
        'spaceAndCapacity',
        'minLeaseMonths',
        'noticeDays',
      ])
    )

    // Pre-deposit checklist highlights utility rates & deposit terms as needing extra attention
    const byId = Object.fromEntries(tr.body.data.preDepositChecklist.map((c: any) => [c.id, c]))
    expect(byId.confirm_utility_rates.needsExtraAttention).toBe(true)
    expect(byId.confirm_deposit_terms.needsExtraAttention).toBe(true)

    // Seeker supplies hypothetical assumptions -> lines marked SEEKER_ASSUMPTION, disclosure STILL honestly marks them missing!
    const assumed = await api(`/api/v1/posts/${sparsePostId}/truerent/estimate`, 'POST', {
      electricKwh: 100,
      waterM3: 5,
      occupants: 1,
      assumedElectricRate: 4000,
      assumedWaterRate: 20000,
      assumedDeposit: 2800000,
    })
    expect(assumed.status).toBe(200)
    expect(assumed.body.data.totals.recurringMonthlyTotal).toBe(2800000 + 400000 + 100000)
    expect(assumed.body.data.totals.firstMonthTotal).toBe(3300000 + 2800000)
    const elecLine = assumed.body.data.recurringLines.find((l: any) => l.code === 'ELECTRIC')
    expect(elecLine.source).toBe('SEEKER_ASSUMPTION')
    expect(assumed.body.data.depositLine.source).toBe('SEEKER_ASSUMPTION')
    expect(assumed.body.data.disclosure.missingCount).toBe(7)
  })

  it('US-127: synchronizes Contract activation & termination across Landlord, CTV referral, and DRAFT posts with notifications', async () => {
    // Invite & activate CTV on fullHouseId, publish a CTV referral post on fullRoomId, and create a DRAFT post on fullRoomId
    const inv = await api('/api/v1/partnerships/invite', 'POST', { houseId: fullHouseId, email: ctv.email }, landlord.token)
    expect(inv.status).toBe(201)
    await api(`/api/v1/partnerships/${inv.body.data.id}/accept`, 'POST', {}, ctv.token)

    const ctvPostRes = await api(
      `/api/v1/partnerships/rooms/${fullRoomId}/post`,
      'POST',
      { title: `CTV giới thiệu T101 ${prefix}` },
      ctv.token
    )
    expect(ctvPostRes.status).toBe(201)
    const ctvPostId = ctvPostRes.body.data.id

    const draftPostRes = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roomId: fullRoomId,
        title: `Bản nháp phụ T101 ${prefix}`,
        content: 'Bản nháp dự phòng',
        price: 3500000,
        location: '88 Nguyễn Thị Thập, Quận 7, TP.HCM',
      },
      landlord.token
    )
    expect(draftPostRes.status).toBe(201)
    const draftPostId = draftPostRes.body.data.id

    // Activate contract on fullRoomId
    const today = new Date().toISOString().slice(0, 10)
    const nextYear = new Date(Date.now() + 180 * 86400 * 1000).toISOString().slice(0, 10)
    const cDraft = await api(
      '/api/v1/contracts/owner',
      'POST',
      { roomId: fullRoomId, tenantEmail: tenant.email, startDate: today, endDate: nextYear, monthlyRent: 3500000, deposit: 7000000 },
      landlord.token
    )
    expect(cDraft.status).toBe(201)
    const contractId = cDraft.body.data.id

    const act = await api(`/api/v1/contracts/owner/${contractId}/activate`, 'POST', {}, landlord.token)
    expect(act.status).toBe(204)

    // Both Landlord PUBLISHED post AND CTV PUBLISHED post are now RENTED; DRAFT post is flagged & cannot be published
    const [pOwner, pCtv, pDraft] = await Promise.all([
      prisma.post.findUnique({ where: { id: fullPostId } }),
      prisma.post.findUnique({ where: { id: ctvPostId } }),
      prisma.post.findUnique({ where: { id: draftPostId } }),
    ])
    expect(pOwner?.status).toBe('RENTED')
    expect(pCtv?.status).toBe('RENTED')
    expect(pDraft?.needsUpdate).toBe(true)

    const tryPublishDraft = await api(`/api/v1/posts/${draftPostId}/publish`, 'POST', {}, landlord.token)
    expect([400, 409]).toContain(tryPublishDraft.status)

    // CTV received notification of automatic contract sync
    const ctvNotice = await prisma.notification.findFirst({
      where: { userId: ctv.id, type: 'CONTRACT_POST_SYNC' },
    })
    expect(ctvNotice).not.toBeNull()

    // Author viewing TrueRent on RENTED post sees contractSync.hasActiveContract === true & isAvailableToRent === false (without tenant PII)
    const ownerView = await api(`/api/v1/posts/${fullPostId}/truerent`, 'GET', undefined, landlord.token)
    expect(ownerView.status).toBe(200)
    expect(ownerView.body.data.contractSync.hasActiveContract).toBe(true)
    expect(ownerView.body.data.contractSync.isAvailableToRent).toBe(false)
    expect(JSON.stringify(ownerView.body.data)).not.toContain(tenant.email)

    // End contract -> room returns AVAILABLE -> RENTED posts flagged needsUpdate=true (NOT silently republished) + landlord notified
    const endRes = await api(
      `/api/v1/contracts/owner/${contractId}/end`,
      'POST',
      { endedOn: today, reason: 'Hết kỳ thuê thử', confirmedBy: 'Chủ trọ' },
      landlord.token
    )
    expect(endRes.status).toBe(204)

    const afterEnd = await prisma.post.findUnique({ where: { id: fullPostId } })
    expect(afterEnd?.status).toBe('RENTED') // US-096 rule: requires landlord confirmPreview to reopen
    expect(afterEnd?.needsUpdate).toBe(true)
    expect(afterEnd?.needsUpdateReason).toContain('Hợp đồng thuê đã kết thúc')

    const landlordNotice = await prisma.notification.findFirst({
      where: { userId: landlord.id, type: 'CONTRACT_POST_SYNC' },
    })
    expect(landlordNotice).not.toBeNull()
  })
})
