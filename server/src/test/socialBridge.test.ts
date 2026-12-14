import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import { Prisma } from '@prisma/client'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `soc-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

let landlordId = 0
let landlordToken = ''
let houseId = 0
let roomId = 0
let publicPostId = 0
let draftPostId = 0

async function api(path: string, method = 'GET', token: string | null = null) {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${base}${path}`, { method, headers })
  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('text/html')) {
    return { status: res.status, html: await res.text(), body: {} as any }
  }
  return { status: res.status, html: '', body: (await res.json().catch(() => ({}))) as any }
}

describe('Checkpoint D — Social Bridge (US-131)', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'social-bridge-test-secret-32chars!'
    const landlord = await prisma.user.create({
      data: {
        email: `${prefix}-landlord@example.test`,
        phone: `0988${Math.floor(100000 + Math.random() * 899999)}`,
        fullName: `Chủ trọ Social ${prefix}`,
        roles: 'LANDLORD',
        passwordHash: 'fixture',
        status: 'ACTIVE',
      },
    })
    landlordId = landlord.id
    landlordToken = jwt.sign(
      { id: landlord.id, email: landlord.email, roles: ['LANDLORD'], tokenVersion: 0 },
      process.env.JWT_SECRET!
    )

    const house = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Khu trọ Social ${prefix}`,
        address: '45 Lê Văn Sỹ, Quận 3, TP.HCM',
        bankAccountNo: '0123456789999',
        bankCode: '970436',
        status: 'ACTIVE',
      },
    })
    houseId = house.id

    const past = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)
    await prisma.utilityRate.createMany({
      data: [
        { houseId, type: 'ELECTRIC', price: new Prisma.Decimal('3500'), effectiveFrom: past },
        { houseId, type: 'WATER', price: new Prisma.Decimal('18000'), billingMode: 'METERED', effectiveFrom: past },
      ],
    })

    const room = await prisma.room.create({
      data: { houseId, roomNumber: 'SB-101', monthlyRent: 4200000, area: 24, capacity: 2, status: 'AVAILABLE' },
    })
    roomId = room.id

    publicPostId = (
      await prisma.post.create({
        data: {
          authorId: landlord.id,
          roomId,
          type: 'FOR_RENT',
          title: `Studio Quận 3 ban công thoáng ${prefix}`,
          content: 'Phòng mới đẹp, giờ giấc tự do.',
          price: new Prisma.Decimal('4200000'),
          depositAmount: new Prisma.Decimal('4200000'),
          minLeaseMonths: 6,
          area: new Prisma.Decimal('24'),
          location: '45 Lê Văn Sỹ, Quận 3, TP.HCM',
          roomType: 'Studio',
          amenities: ['Máy lạnh', 'Wi-Fi', 'Ban công'],
          contactName: 'Anh Hoàng',
          contactPhone: '0911222333',
          referralCode: `REF-${prefix}`,
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
        },
      })
    ).id

    draftPostId = (
      await prisma.post.create({
        data: {
          authorId: landlord.id,
          type: 'FOR_RENT',
          title: `Tin nháp chưa xuất bản ${prefix}`,
          content: 'Bản nháp.',
          price: new Prisma.Decimal('3000000'),
          location: 'Quận 3, TP.HCM',
          status: 'DRAFT',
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
    await prisma.utilityRate.deleteMany({ where: { houseId } })
    await prisma.room.deleteMany({ where: { houseId } })
    await prisma.house.deleteMany({ where: { id: houseId } })
    await prisma.user.deleteMany({ where: { id: landlordId } })
  })

  it('1. generates compliant Facebook/Zalo share URLs & 3 transparent TrueRent templates without leaking private contactPhone/email/bank data or fake Verified badges', async () => {
    // Public HTTPS domain origin check
    const pubOriginRes = await api(
      `/api/v1/posts/${publicPostId}/share-kit?origin=${encodeURIComponent('https://tromate.vn')}`
    )
    expect(pubOriginRes.status).toBe(200)
    const kit = pubOriginRes.body.data

    // Preserves referral code in canonical shareUrl
    expect(kit.shareUrl).toBe(`https://tromate.vn/posts/${publicPostId}?ref=${encodeURIComponent(`REF-${prefix}`)}`)
    expect(kit.isPublicHttpsDomain).toBe(true)

    // Official Facebook sharer & Zalo share plugin URLs
    expect(kit.platforms.facebook.shareDialogUrl).toContain('https://www.facebook.com/sharer/sharer.php?u=')
    expect(kit.platforms.zalo.shareUrl).toContain('https://sp.zalo.me/plugins/share?url=')

    // 3 structured templates with exact TrueRent figures (4,200,000 + 80*3500 + 6*18000 = 4,588,000 recurring; + 4,200,000 deposit = 8,788,000 first month)
    expect(kit.templates).toHaveLength(3)
    const fullTpl = kit.templates.find((t: any) => t.id === 'TRANSPARENT_COST')
    expect(fullTpl.content).toContain('4.200.000 đ/tháng')
    expect(fullTpl.content).toContain('3.500 đ/kWh')
    expect(fullTpl.content).toContain('18.000 đ/m³')
    expect(fullTpl.content).toContain('4.588.000 đ/tháng')
    expect(fullTpl.content).toContain('8.788.000 đ')

    // Zero private PII leaks (no contactPhone, no author email, no bankAccountNo) & no fake "Đã xác minh"
    const allText = JSON.stringify(kit)
    expect(allText).not.toContain('0911222333')
    expect(allText).not.toContain('0123456789999')
    expect(allText).not.toContain(`${prefix}-landlord@example.test`)
    expect(allText).not.toContain('Đã xác minh')

    // Localhost origin honestly flags requiresPublicHttpsForCardPreview
    const localRes = await api(
      `/api/v1/posts/${publicPostId}/share-kit?origin=${encodeURIComponent('http://localhost:5173')}`
    )
    expect(localRes.body.data.isPublicHttpsDomain).toBe(false)
    expect(localRes.body.data.platforms.zalo.requiresPublicHttpsForCardPreview).toBe(true)
  })

  it('2. blocks anonymous share-kit access to DRAFT posts (404) while allowing author preview, and serves sanitized OpenGraph HTML card', async () => {
    const anonDraft = await api(`/api/v1/posts/${draftPostId}/share-kit`)
    expect(anonDraft.status).toBe(404)

    const authorDraft = await api(`/api/v1/posts/${draftPostId}/share-kit`, 'GET', landlordToken)
    expect(authorDraft.status).toBe(200)
    expect(authorDraft.body.data.isPublicStatus).toBe(false)

    const og = await api(`/api/v1/posts/${publicPostId}/og-card?origin=${encodeURIComponent('https://tromate.vn')}`)
    expect(og.status).toBe(200)
    expect(og.html).toContain('property="og:title"')
    expect(og.html).toContain(`Studio Quận 3 ban công thoáng ${prefix}`)
    expect(og.html).not.toContain('0911222333')
  })
})
