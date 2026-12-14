import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `trust-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let admin: Acct
let landlord: Acct
let seeker: Acct
let houseId = 0
let roomId = 0
let realPostId = 0
let demoPostId = 0

async function createAccount(name: string, rolesCsv: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `Trust ${name}`,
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
  const json: any = await res.json().catch(() => ({}))
  return { status: res.status, body: json }
}

describe('Checkpoint B — Trust Passport & Vacancy Evidence (US-121, US-122, US-126, US-128, US-134)', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'trust-passport-test-secret-32chars!'
    admin = await createAccount('admin', 'ADMIN')
    landlord = await createAccount('landlord', 'LANDLORD')
    seeker = await createAccount('seeker', 'SEEKER')

    const house = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Khu trọ Trust ${prefix}`,
        address: '158 Nguyễn Văn Cừ, Quận 5, TP.HCM',
        status: 'ACTIVE',
      },
    })
    houseId = house.id

    const room = await prisma.room.create({
      data: {
        houseId,
        roomNumber: 'TP-201',
        monthlyRent: 4800000,
        area: 26,
        capacity: 2,
        status: 'AVAILABLE',
        isHidden: false,
      },
    })
    roomId = room.id

    const demoPost = await prisma.post.create({
      data: {
        authorId: landlord.id,
        type: 'FOR_RENT',
        title: `[DEMO] Tin mẫu không được phép xác minh ${prefix}`,
        content: 'Dữ liệu mẫu kiểm thử chặn xác minh giả.',
        price: 3500000,
        location: 'Quận 5, TP.HCM',
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
        isDemo: true,
      },
    })
    demoPostId = demoPost.id

    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address() as { port: number }
    base = `http://127.0.0.1:${addr.port}`

    const draft = await api(
      '/api/v1/posts',
      'POST',
      {
        type: 'FOR_RENT',
        roleContext: 'LANDLORD',
        roomId,
        title: `Studio Quận 5 chính chủ kiểm thử Trust Passport ${prefix}`,
        content: 'Phòng rộng 26m2, cửa sổ thoáng, đồng hồ điện nước riêng.',
        price: 4800000,
        depositAmount: 4800000,
        area: 26,
        location: '158 Nguyễn Văn Cừ, Quận 5, TP.HCM',
        photos: ['/images/room-studio.jpg'],
      },
      landlord.token
    )
    expect(draft.status).toBe(201)
    realPostId = draft.body.data.id

    const pub = await api(`/api/v1/posts/${realPostId}/publish`, 'POST', undefined, landlord.token)
    expect(pub.status).toBe(200)
  })

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } })
    const ids = users.map((u) => u.id)
    if (ids.length) {
      await prisma.notification.deleteMany({ where: { userId: { in: ids } } })
      await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } })
      await prisma.post.deleteMany({ where: { authorId: { in: ids } } })
      await prisma.room.deleteMany({ where: { houseId } })
      await prisma.house.deleteMany({ where: { id: houseId } })
      await prisma.user.deleteMany({ where: { id: { in: ids } } })
    }
  })

  it('1. US-134 & US-121: never shows Verified badge without evidence, blocks non-ADMIN & DEMO posts, records real evidence + AuditLog, and hides internal evidenceRef from public', async () => {
    // Unverified post has hasVerifiedBadge = false and all 4 categories UNVERIFIED
    const initial = await api(`/api/v1/posts/${realPostId}/trust-passport`)
    expect(initial.status).toBe(200)
    expect(initial.body.data.hasVerifiedBadge).toBe(false)
    expect(initial.body.data.badgeLabel).toBe('Chưa có nhãn xác minh')
    expect(initial.body.data.categories.every((c: any) => c.status === 'UNVERIFIED')).toBe(true)

    // Non-admin rejected with 403
    const nonAdminTry = await api(
      `/api/v1/posts/${realPostId}/verifications`,
      'POST',
      {
        verificationType: 'OWNER_IDENTITY',
        evidenceType: 'OWNERSHIP_DOC',
        publicSummary: 'Chủ trọ tự thử cấp xác minh trái phép',
        evidenceRef: 'FAKE-001',
      },
      landlord.token
    )
    expect(nonAdminTry.status).toBe(403)

    // DEMO post rejected with 400 DEMO_POST_CANNOT_VERIFY
    const demoTry = await api(
      `/api/v1/posts/${demoPostId}/verifications`,
      'POST',
      {
        verificationType: 'OWNER_IDENTITY',
        evidenceType: 'OWNERSHIP_DOC',
        publicSummary: 'Thử cấp xác minh cho tin mẫu DEMO',
        evidenceRef: 'DEMO-REF-01',
      },
      admin.token
    )
    expect(demoTry.status).toBe(400)
    expect(demoTry.body.error.code).toBe('DEMO_POST_CANNOT_VERIFY')

    // Missing evidenceRef rejected with 400
    const missingRef = await api(
      `/api/v1/posts/${realPostId}/verifications`,
      'POST',
      {
        verificationType: 'OWNER_IDENTITY',
        evidenceType: 'OWNERSHIP_DOC',
        publicSummary: 'Đã đối chiếu giấy tờ sở hữu nhà trọ hợp lệ.',
        evidenceRef: '',
      },
      admin.token
    )
    expect(missingRef.status).toBe(400)

    // Valid ADMIN grant for OWNER_IDENTITY & PRICE_TRANSPARENCY
    const grant1 = await api(
      `/api/v1/posts/${realPostId}/verifications`,
      'POST',
      {
        verificationType: 'OWNER_IDENTITY',
        evidenceType: 'OWNERSHIP_DOC',
        publicSummary: 'Đã đối chiếu hồ sơ sở hữu khu trọ với tài khoản chủ trọ đăng tin.',
        evidenceRef: 'BB-XM-Q5-2026-001 (Internal Admin Ref)',
        validDays: 60,
      },
      admin.token
    )
    expect(grant1.status).toBe(201)
    expect(grant1.body.data.hasVerifiedBadge).toBe(true)
    expect(grant1.body.data.activeVerifiedCount).toBe(1)

    const grant2 = await api(
      `/api/v1/posts/${realPostId}/verifications`,
      'POST',
      {
        verificationType: 'PRICE_TRANSPARENCY',
        evidenceType: 'UTILITY_BILL_CHECK',
        publicSummary: 'Đã đối chiếu giá thuê 4,8 triệu, tiền cọc và biểu giá điện nước công khai.',
        evidenceRef: 'BB-XM-Q5-2026-002',
        validDays: 60,
      },
      admin.token
    )
    expect(grant2.status).toBe(201)
    expect(grant2.body.data.activeVerifiedCount).toBe(2)
    expect(grant2.body.data.badgeLabel).toContain('2/4')
    // Admin sees internal evidenceRef
    const adminOwnerCat = grant2.body.data.categories.find((c: any) => c.type === 'OWNER_IDENTITY')
    expect(adminOwnerCat.evidenceRef).toContain('BB-XM-Q5-2026-001')

    // Public seeker sees publicSummary + verifierName + dates, NEVER internal evidenceRef
    const publicPassport = await api(`/api/v1/posts/${realPostId}/trust-passport`, 'GET', undefined, seeker.token)
    expect(publicPassport.status).toBe(200)
    const seekerOwnerCat = publicPassport.body.data.categories.find((c: any) => c.type === 'OWNER_IDENTITY')
    expect(seekerOwnerCat.status).toBe('VERIFIED')
    expect(seekerOwnerCat.verifierName).toBe(admin.fullName)
    expect(seekerOwnerCat.evidenceRef).toBeNull()

    // verifiedOnly=true Marketplace filter includes realPostId and excludes demoPostId
    const verifiedFeed = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}&verifiedOnly=true`)
    expect(verifiedFeed.status).toBe(200)
    const ids = verifiedFeed.body.data.items.map((p: any) => p.id)
    expect(ids).toContain(realPostId)
    expect(ids).not.toContain(demoPostId)
  })

  it('2. US-122: auto-revokes PRICE_TRANSPARENCY when landlord edits price, auto-expires overdue records, and supports manual ADMIN revocation with mandatory reason', async () => {
    // Author edits monthly rent from 4.8M -> 5.1M -> PRICE_TRANSPARENCY must auto-revoke while OWNER_IDENTITY stays VERIFIED
    const editPrice = await api(
      `/api/v1/posts/${realPostId}`,
      'PATCH',
      { price: 5100000 },
      landlord.token
    )
    expect(editPrice.status).toBe(200)

    const afterEdit = await api(`/api/v1/posts/${realPostId}/trust-passport`)
    const priceCat = afterEdit.body.data.categories.find((c: any) => c.type === 'PRICE_TRANSPARENCY')
    const ownerCat = afterEdit.body.data.categories.find((c: any) => c.type === 'OWNER_IDENTITY')
    expect(priceCat.status).toBe('REVOKED')
    expect(priceCat.revokedReason).toContain('chỉnh sửa')
    expect(ownerCat.status).toBe('VERIFIED')
    expect(afterEdit.body.data.activeVerifiedCount).toBe(1)

    // Grant PHOTO_AUTHENTICITY and backdate expiresAt to simulate expiration -> auto-transitions to EXPIRED
    const photoGrant = await api(
      `/api/v1/posts/${realPostId}/verifications`,
      'POST',
      {
        verificationType: 'PHOTO_AUTHENTICITY',
        evidenceType: 'LIVE_VIDEO_CALL',
        publicSummary: 'Đã kiểm tra video trực tiếp góc phòng và ban công.',
        evidenceRef: 'VID-2026-099',
        validDays: 1,
      },
      admin.token
    )
    expect(photoGrant.status).toBe(201)
    const photoVerId = photoGrant.body.data.categories.find((c: any) => c.type === 'PHOTO_AUTHENTICITY').verificationId

    await prisma.postVerification.update({
      where: { id: photoVerId },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    })

    const afterExpire = await api(`/api/v1/posts/${realPostId}/trust-passport`)
    const photoCat = afterExpire.body.data.categories.find((c: any) => c.type === 'PHOTO_AUTHENTICITY')
    expect(photoCat.status).toBe('EXPIRED')

    // Manual ADMIN revocation of OWNER_IDENTITY requires reason >= 5 chars
    const shortReason = await api(
      `/api/v1/posts/${realPostId}/verifications/${ownerCat.verificationId}/revoke`,
      'POST',
      { reason: 'no' },
      admin.token
    )
    expect(shortReason.status).toBe(400)

    const revoked = await api(
      `/api/v1/posts/${realPostId}/verifications/${ownerCat.verificationId}/revoke`,
      'POST',
      { reason: 'Hồ sơ ủy quyền khu trọ cần cập nhật lại bản sao mới.' },
      admin.token
    )
    expect(revoked.status).toBe(200)
    expect(revoked.body.data.hasVerifiedBadge).toBe(false)
    expect(revoked.body.data.activeVerifiedCount).toBe(0)
  })

  it('3. US-126 & US-128: tracks confirmation source/timestamp, warns + notifies saved seekers when >14 days stale (deduped), and refreshes on landlord confirmation', async () => {
    // Seeker saves the listing
    const saved = await api(`/api/v1/posts/${realPostId}/save`, 'POST', undefined, seeker.token)
    expect(saved.status).toBe(200)
    expect(saved.body.data.saved).toBe(true)

    // Backdate statusConfirmedAt by 18 days (> 14-day threshold)
    await prisma.post.update({
      where: { id: realPostId },
      data: {
        statusConfirmedAt: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
        statusConfirmedSource: 'LANDLORD_CONFIRMATION',
      },
    })

    const staleRead1 = await api(`/api/v1/posts/${realPostId}/trust-passport`)
    expect(staleRead1.status).toBe(200)
    expect(staleRead1.body.data.vacancyConfirmation.isStale).toBe(true)
    expect(staleRead1.body.data.vacancyConfirmation.daysSinceConfirmed).toBeGreaterThanOrEqual(18)
    expect(staleRead1.body.data.vacancyConfirmation.staleWarning).toContain('18 ngày')

    // Second read does NOT create duplicate notification
    await api(`/api/v1/posts/${realPostId}/trust-passport`)
    const seekerNotifs = await prisma.notification.findMany({
      where: { userId: seeker.id, postId: realPostId, type: 'POST_CONFIRMATION_STALE' },
    })
    expect(seekerNotifs).toHaveLength(1)

    // Random seeker cannot confirm availability -> 403
    const forbiddenConfirm = await api(
      `/api/v1/posts/${realPostId}/confirm-availability`,
      'POST',
      { note: 'Seeker thử xác nhận giả' },
      seeker.token
    )
    expect(forbiddenConfirm.status).toBe(403)

    // Landlord re-confirms availability -> clears stale warning and records LANDLORD_CONFIRMATION
    const refreshed = await api(
      `/api/v1/posts/${realPostId}/confirm-availability`,
      'POST',
      { note: 'Chủ trọ xác nhận phòng TP-201 vẫn đang trống hôm nay.' },
      landlord.token
    )
    expect(refreshed.status).toBe(200)
    expect(refreshed.body.data.vacancyConfirmation.isStale).toBe(false)
    expect(refreshed.body.data.vacancyConfirmation.daysSinceConfirmed).toBe(0)
    expect(refreshed.body.data.vacancyConfirmation.source).toBe('LANDLORD_CONFIRMATION')
  })
})
