import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'
import {
  detectAntiBotOrCaptcha,
  evaluateRobotsTxt,
  FetchLike,
  runOpenStreetMapHcmcDiscovery,
} from '../services/listingImportService.js'

const prefix = `limport-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let admin: Acct
let landlord: Acct
let seeker: Acct

let realHouseId = 0
let realPostId = 0
let demoHouseId = 0
let demoPostId = 0
const createdImportPostIds: number[] = []

async function createAccount(name: string, role: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `ImportTest ${name}`,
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

describe('Automated Rental Listing Discovery & Moderation Pipeline (/api/v1/ops/listing-imports)', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'listing-import-pipeline-test-secret-32chars!'
    await prisma.listingImport.deleteMany({ where: { externalListingId: { startsWith: prefix } } })

    admin = await createAccount('admin', 'ADMIN')
    landlord = await createAccount('landlord', 'LANDLORD')
    seeker = await createAccount('seeker', 'SEEKER')

    // Pre-existing real owner post & DEMO post to verify strict data isolation
    const rh = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Khu nhà chính chủ ${prefix}`,
        address: 'Phường Tân Hưng, Quận 7, TP.HCM',
        status: 'ACTIVE',
        isDemo: false,
      },
    })
    realHouseId = rh.id
    const rp = await prisma.post.create({
      data: {
        authorId: landlord.id,
        type: 'FOR_RENT',
        isDemo: false,
        title: `Tin chính chủ ${prefix}`,
        content: 'Nội dung chính chủ.',
        price: 4200000,
        location: 'Phường Tân Hưng, Quận 7, TP.HCM',
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
    })
    realPostId = rp.id

    const dh = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `[DEMO] Khu mẫu ${prefix}`,
        address: 'Khu minh họa [DEMO], Quận 10, TP.HCM',
        status: 'ACTIVE',
        isDemo: true,
      },
    })
    demoHouseId = dh.id
    const dp = await prisma.post.create({
      data: {
        authorId: landlord.id,
        type: 'FOR_RENT',
        isDemo: true,
        title: `[DEMO] Tin mẫu ${prefix}`,
        content: 'Nội dung mẫu.',
        price: 3000000,
        location: 'Khu minh họa [DEMO], Quận 10, TP.HCM',
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
    })
    demoPostId = dp.id

    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address() as { port: number }
    base = `http://127.0.0.1:${addr.port}`
  })

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    await prisma.listingImport.deleteMany({
      where: {
        OR: [
          { externalListingId: { contains: prefix } },
          { sourceUrl: { contains: prefix } },
          { externalListingId: { startsWith: 'osm:node:99001' } },
        ],
      },
    })
    if (createdImportPostIds.length > 0) {
      await prisma.post.deleteMany({ where: { id: { in: createdImportPostIds } } })
    }
    await prisma.post.deleteMany({ where: { id: { in: [realPostId, demoPostId].filter(Boolean) } } })
    await prisma.house.deleteMany({ where: { id: { in: [realHouseId, demoHouseId].filter(Boolean) } } })
    await prisma.user.deleteMany({
      where: { id: { in: [admin?.id, landlord?.id, seeker?.id].filter(Boolean) as number[] } },
    })
  })

  it('enforces ADMIN-only RBAC on all /api/v1/ops/listing-imports endpoints', async () => {
    const unauth = await api('/api/v1/ops/listing-imports')
    expect(unauth.status).toBe(401)

    const seekerRes = await api('/api/v1/ops/listing-imports', 'GET', undefined, seeker.token)
    expect(seekerRes.status).toBe(403)

    const landlordRes = await api(
      '/api/v1/ops/listing-imports',
      'POST',
      {
        sourceUrl: `https://partner.tromate.local/${prefix}/unauth`,
        title: 'Thử nghiệm sai quyền',
        districtWard: 'Quận 7, TP.HCM',
      },
      landlord.token
    )
    expect(landlordRes.status).toBe(403)

    const adminRes = await api('/api/v1/ops/listing-imports', 'GET', undefined, admin.token)
    expect(adminRes.status).toBe(200)
    expect(adminRes.body.data.auditedSources.length).toBeGreaterThanOrEqual(5)
  })

  it('evaluates robots.txt Disallow/Crawl-delay rules and detects anti-bot/CAPTCHA challenges without bypassing', () => {
    const mogiRobots = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /Property/',
      'Crawl-delay: 10',
    ].join('\n')

    const denied = evaluateRobotsTxt(mogiRobots, '/Property/cho-thue-phong-tro-q7-123')
    expect(denied.allowed).toBe(false)
    expect(denied.crawlDelaySec).toBe(10)

    const pt123Robots = ['User-agent: *', 'Allow: /', 'Disallow: *?paged=*'].join('\n')
    expect(evaluateRobotsTxt(pt123Robots, '/tinh-thanh/ho-chi-minh?paged=2').allowed).toBe(false)
    expect(evaluateRobotsTxt(pt123Robots, '/robots.txt').allowed).toBe(true)

    // Anti-bot / CAPTCHA detector triggers immediate abort on 403, 429, or Turnstile/reCAPTCHA markup
    expect(detectAntiBotOrCaptcha(429, {}, 'Too Many Requests')).toBe(true)
    expect(detectAntiBotOrCaptcha(200, {}, '<div class="cf-turnstile">Verify you are human</div>')).toBe(true)
    expect(detectAntiBotOrCaptcha(200, {}, '{"elements":[]}')).toBe(false)
  })

  it('prevents duplicates across canonical URL, externalListingId, and attribute fingerprint while stripping PII/photos', async () => {
    const first = await api(
      '/api/v1/ops/listing-imports',
      'POST',
      {
        items: [
          {
            sourceUrl: `https://partner.tromate.local/${prefix}/ktx-01?utm_source=facebook&fbclid=abc123/`,
            sourceName: 'Ký túc xá Đối tác Khu Nam',
            externalListingId: `${prefix}-EXT-01`,
            title: 'Phòng ký túc xá sinh viên liên hệ 0909 123 456 hoặc ktx@gmail.com',
            districtWard: 'Phường Tân Hưng, Quận 7, TP.HCM',
            price: 2400000,
            area: 20,
            amenities: ['Wi-Fi', 'Chỗ để xe'],
            reusePermission: 'OWNER_CONSENT_GRANTED',
            permissionEvidence: 'Văn bản hợp tác KTX-2026-01',
            photos: ['https://thirdparty.example/copied-photo.jpg'],
            contactPhone: '0909123456',
          },
        ],
      },
      admin.token
    )
    expect(first.status).toBe(201)
    expect(first.body.data.insertedCount).toBe(1)
    const item = first.body.data.items[0]
    expect(item.title).not.toContain('0909 123 456')
    expect(item.title).not.toContain('ktx@gmail.com')
    expect(item.sourceUrl).toBe(`https://partner.tromate.local/${prefix}/ktx-01`)
    expect(item.importStatus).toBe('DISCOVERED')
    expect(item.verificationStatus).toBe('UNVERIFIED')

    // Layer 1 duplicate: same URL with different tracking params
    const dupUrl = await api(
      '/api/v1/ops/listing-imports',
      'POST',
      {
        sourceUrl: `https://partner.tromate.local/${prefix}/ktx-01?gclid=xyz999`,
        sourceName: 'Ký túc xá Đối tác Khu Nam',
        externalListingId: `${prefix}-EXT-999`,
        title: 'Tiêu đề khác',
        districtWard: 'Quận 7, TP.HCM',
      },
      admin.token
    )
    expect(dupUrl.status).toBe(201)
    expect(dupUrl.body.data.insertedCount).toBe(0)
    expect(dupUrl.body.data.duplicateCount).toBe(1)

    // Layer 2 duplicate: different URL, same (sourceName, externalListingId)
    const dupExtId = await api(
      '/api/v1/ops/listing-imports',
      'POST',
      {
        sourceUrl: `https://partner.tromate.local/${prefix}/ktx-01-mirror`,
        sourceName: 'Ký túc xá Đối tác Khu Nam',
        externalListingId: `${prefix}-EXT-01`,
        title: 'Bản sao khác URL',
        districtWard: 'Quận 7, TP.HCM',
      },
      admin.token
    )
    expect(dupExtId.body.data.insertedCount).toBe(0)
    expect(dupExtId.body.data.duplicateCount).toBe(1)

    // Layer 3 duplicate: different URL & ID, identical normalized attributes (title + district + price + area)
    const dupFingerprint = await api(
      '/api/v1/ops/listing-imports',
      'POST',
      {
        sourceUrl: `https://partner.tromate.local/${prefix}/ktx-01-repost`,
        sourceName: 'Nguồn đối tác khác',
        externalListingId: `${prefix}-EXT-OTHER`,
        title: item.title,
        districtWard: 'Phường Tân Hưng, Quận 7, TP.HCM',
        price: 2400000,
        area: 20,
      },
      admin.token
    )
    expect(dupFingerprint.body.data.insertedCount).toBe(0)
    expect(dupFingerprint.body.data.duplicateCount).toBe(1)
  })

  it('locks restricted commercial portals to METADATA_REFERENCE_ONLY and blocks approval/publication', async () => {
    const refRes = await api(
      '/api/v1/ops/listing-imports',
      'POST',
      {
        sourceUrl: `https://phongtro123.com/phong-tro-tham-chieu-${prefix}.html`,
        externalListingId: `${prefix}-PT123`,
        title: 'Phòng siêu đẹp giá rẻ gọi ngay 0988777666',
        districtWard: 'Phường Gia Định, Bình Thạnh, TP.HCM',
        price: 3500000,
        area: 25,
        amenities: ['Máy lạnh'],
      },
      admin.token
    )
    expect(refRes.status).toBe(201)
    const refItem = refRes.body.data.items[0]
    expect(refItem.reusePermission).toBe('METADATA_REFERENCE_ONLY')
    expect(refItem.title).toContain('[Tham chiếu nguồn hạn chế]')
    expect(refItem.title).not.toContain('0988777666')
    expect(refItem.price).toBeNull()
    expect(refItem.amenities).toEqual([])

    // Move DISCOVERED -> PENDING_PERMISSION succeeds (enters permission audit)
    const step2 = await api(
      `/api/v1/ops/listing-imports/${refItem.id}/transition`,
      'PATCH',
      { targetStatus: 'PENDING_PERMISSION' },
      admin.token
    )
    expect(step2.status).toBe(200)
    expect(step2.body.data.importStatus).toBe('PENDING_PERMISSION')

    // Attempt PENDING_PERMISSION -> PENDING_VERIFICATION without owner consent MUST BE BLOCKED!
    const blockedStep3 = await api(
      `/api/v1/ops/listing-imports/${refItem.id}/transition`,
      'PATCH',
      { targetStatus: 'PENDING_VERIFICATION' },
      admin.token
    )
    expect(blockedStep3.status).toBe(400)
    expect(blockedStep3.body.error.code).toBe('PERMISSION_NOT_GRANTED')
  })

  it('ingests OpenStreetMap Overpass ODbL items cleanly, enforces 5-stage workflow, and isolates DEMO/owner data', async () => {
    const mockFetcher: FetchLike = async (url) => {
      if (url.endsWith('/robots.txt')) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          text: async () => 'User-agent: *\nAllow: /api/interpreter\n',
        }
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () =>
          JSON.stringify({
            elements: [
              {
                type: 'node',
                id: 99001122,
                lat: 10.8752,
                lon: 106.8012,
                tags: {
                  building: 'dormitory',
                  name: `Ký túc xá Đại học Quốc gia Khu B ${prefix}`,
                  'addr:subdistrict': 'Phường Linh Xuân',
                  'addr:district': 'TP Thủ Đức',
                  internet_access: 'wlan',
                  phone: '+84 28 3724 2160',
                  email: 'ktx@vnuhcm.edu.vn',
                },
              },
            ],
          }),
      }
    }

    const osmRun = await runOpenStreetMapHcmcDiscovery(
      { id: admin.id, roles: ['ADMIN'] },
      { limit: 4, fetcher: mockFetcher }
    )
    expect(osmRun.insertedCount).toBe(1)
    const osmItem = osmRun.items[0]
    expect(osmItem.reusePermission).toBe('OPEN_DATA_ATTRIBUTION')
    expect(osmItem.importStatus).toBe('DISCOVERED')
    expect(osmItem.verificationStatus).toBe('UNVERIFIED')
    expect(osmItem.amenities).toContain('Wi-Fi')
    expect(JSON.stringify(osmItem)).not.toContain('3724 2160')
    expect(JSON.stringify(osmItem)).not.toContain('ktx@vnuhcm.edu.vn')

    // Cannot skip stages directly from DISCOVERED to APPROVED or PUBLISHED
    const skipAttempt = await api(
      `/api/v1/ops/listing-imports/${osmItem.id}/transition`,
      'PATCH',
      { targetStatus: 'APPROVED' },
      admin.token
    )
    expect(skipAttempt.status).toBe(400)
    expect(skipAttempt.body.error.code).toBe('INVALID_STAGE_TRANSITION')

    // Stage 2: DISCOVERED -> PENDING_PERMISSION
    const s2 = await api(
      `/api/v1/ops/listing-imports/${osmItem.id}/transition`,
      'PATCH',
      { targetStatus: 'PENDING_PERMISSION' },
      admin.token
    )
    expect(s2.status).toBe(200)
    expect(s2.body.data.importStatus).toBe('PENDING_PERMISSION')

    // Stage 3: PENDING_PERMISSION -> PENDING_VERIFICATION (valid ODbL attribution evidence already attached)
    const s3 = await api(
      `/api/v1/ops/listing-imports/${osmItem.id}/transition`,
      'PATCH',
      { targetStatus: 'PENDING_VERIFICATION' },
      admin.token
    )
    expect(s3.status).toBe(200)
    expect(s3.body.data.importStatus).toBe('PENDING_VERIFICATION')

    // Stage 4 blocked if verificationStatus is still IN_PROGRESS / UNVERIFIED
    const s4Blocked = await api(
      `/api/v1/ops/listing-imports/${osmItem.id}/transition`,
      'PATCH',
      { targetStatus: 'APPROVED', verificationStatus: 'IN_PROGRESS', verificationNote: 'Đang gọi xác minh' },
      admin.token
    )
    expect(s4Blocked.status).toBe(400)
    expect(s4Blocked.body.error.code).toBe('VERIFICATION_REQUIRED')

    // Stage 4 succeeds when VERIFIED with verification note
    const s4 = await api(
      `/api/v1/ops/listing-imports/${osmItem.id}/transition`,
      'PATCH',
      {
        targetStatus: 'APPROVED',
        verificationStatus: 'VERIFIED',
        verificationNote: 'Đã đối chiếu biểu phí công khai KTX năm học 2026 và còn chỗ đăng ký',
        area: 24,
      },
      admin.token
    )
    expect(s4.status).toBe(200)
    expect(s4.body.data.importStatus).toBe('APPROVED')

    // Stage 5 blocked until verified monthly rent > 0 is provided
    const s5NoPrice = await api(
      `/api/v1/ops/listing-imports/${osmItem.id}/transition`,
      'PATCH',
      { targetStatus: 'PUBLISHED' },
      admin.token
    )
    expect(s5NoPrice.status).toBe(400)
    expect(s5NoPrice.body.error.code).toBe('VERIFIED_PRICE_REQUIRED')

    // Stage 5 succeeds once verified price is supplied — creates transparent Post under ADMIN (zero fake users!)
    const userCountBefore = await prisma.user.count()
    const s5 = await api(
      `/api/v1/ops/listing-imports/${osmItem.id}/transition`,
      'PATCH',
      { targetStatus: 'PUBLISHED', price: 1200000 },
      admin.token
    )
    expect(s5.status).toBe(200)
    expect(s5.body.data.importStatus).toBe('PUBLISHED')
    expect(s5.body.data.publishedPostId).toBeGreaterThan(0)
    createdImportPostIds.push(s5.body.data.publishedPostId)

    const userCountAfter = await prisma.user.count()
    expect(userCountAfter).toBe(userCountBefore) // Zero fake landlord accounts created!

    const publishedPost = await prisma.post.findUniqueOrThrow({ where: { id: s5.body.data.publishedPostId } })
    expect(publishedPost.isDemo).toBe(false)
    expect(publishedPost.authorId).toBe(admin.id)
    expect(publishedPost.content).toContain('ODbL 1.0')

    // Pre-existing real post & DEMO post remain 100% untouched
    const [realCheck, demoCheck] = await Promise.all([
      prisma.post.findUnique({ where: { id: realPostId } }),
      prisma.post.findUnique({ where: { id: demoPostId } }),
    ])
    expect(realCheck?.title).toBe(`Tin chính chủ ${prefix}`)
    expect(demoCheck?.isDemo).toBe(true)
  })
})
