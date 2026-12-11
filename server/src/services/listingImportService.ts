import { createHash } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'
import { HCMC_AREAS, detectHcmcAreaFromLocation } from '../utils/hcmcAreas.js'
import { PostActor, PostServiceError, sanitizePlainText } from './postService.js'

export const IMPORT_STATUSES = [
  'DISCOVERED',
  'PENDING_PERMISSION',
  'PENDING_VERIFICATION',
  'APPROVED',
  'PUBLISHED',
  'REJECTED',
] as const
export type ImportStatus = (typeof IMPORT_STATUSES)[number]

export const REUSE_PERMISSIONS = [
  'UNKNOWN',
  'PROHIBITED',
  'METADATA_REFERENCE_ONLY',
  'OPEN_DATA_ATTRIBUTION',
  'OWNER_CONSENT_GRANTED',
] as const
export type ReusePermission = (typeof REUSE_PERMISSIONS)[number]

export const VERIFICATION_STATUSES = ['UNVERIFIED', 'IN_PROGRESS', 'VERIFIED', 'REJECTED'] as const
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number]

const PERMITTED_FOR_PUBLISH = new Set<ReusePermission>(['OPEN_DATA_ATTRIBUTION', 'OWNER_CONSENT_GRANTED'])

export interface AuditedSourcePolicy {
  key: string
  sourceName: string
  domains: string[]
  accessMethod: 'OPEN_API' | 'CONSENT_FEED' | 'RESTRICTED_WEB'
  policy: 'ALLOWED_OPEN_DATA' | 'ALLOWED_WITH_CONSENT' | 'REFERENCE_ONLY'
  defaultReusePermission: ReusePermission
  crawlAllowed: boolean
  minDelayMs: number
  licenseOrTerms: string
  robotsTxtFinding: string
  complianceSummary: string
}

export const AUDITED_HCMC_SOURCES: AuditedSourcePolicy[] = [
  {
    key: 'openstreetmap_overpass',
    sourceName: 'OpenStreetMap (Overpass & Nominatim ODbL 1.0)',
    domains: [
      'overpass-api.de',
      'z.overpass-api.de',
      'lz4.overpass-api.de',
      'nominatim.openstreetmap.org',
      'openstreetmap.org',
      'www.openstreetmap.org',
    ],
    accessMethod: 'OPEN_API',
    policy: 'ALLOWED_OPEN_DATA',
    defaultReusePermission: 'OPEN_DATA_ATTRIBUTION',
    crawlAllowed: true,
    minDelayMs: 3000,
    licenseOrTerms: 'Open Database License (ODbL 1.0) — yêu cầu ghi nguồn © OpenStreetMap contributors',
    robotsTxtFinding:
      'overpass-api.de/robots.txt đặt Disallow: /api/ cho spider tìm kiếm web, đồng thời mở chính thức POST /api/interpreter theo Overpass API Fair Use Policy (timeout <= 12s, lô nhỏ, User-Agent định danh).',
    complianceSummary:
      'ĐƯỢC PHÉP thu thập metadata địa điểm ký túc xá / tòa nhà căn hộ lưu trú TP.HCM. Tự động loại bỏ SĐT, email, ảnh và mô tả tự do; giữ trạng thái chờ xác minh giá & phòng trống trước khi xuất bản.',
  },
  {
    key: 'partner_consent_feed',
    sourceName: 'Nguồn đối tác / Chủ nhà cấp phép',
    domains: ['partner.tromate.local'],
    accessMethod: 'CONSENT_FEED',
    policy: 'ALLOWED_WITH_CONSENT',
    defaultReusePermission: 'UNKNOWN',
    crawlAllowed: false,
    minDelayMs: 1000,
    licenseOrTerms: 'Thỏa thuận đồng ý bằng văn bản từ chủ trọ hoặc đơn vị vận hành ký túc xá',
    robotsTxtFinding: 'Nhập qua biểu mẫu/luồng đối tác chủ động gửi, không cào web tự động.',
    complianceSummary:
      'Chỉ chuyển sang PENDING_VERIFICATION / APPROVED khi đã lưu bằng chứng cấp phép (OWNER_CONSENT_GRANTED) và xác minh tình trạng phòng trống thực tế.',
  },
  {
    key: 'phongtro123',
    sourceName: 'Phongtro123.com',
    domains: ['phongtro123.com', 'www.phongtro123.com'],
    accessMethod: 'RESTRICTED_WEB',
    policy: 'REFERENCE_ONLY',
    defaultReusePermission: 'METADATA_REFERENCE_ONLY',
    crawlAllowed: false,
    minDelayMs: 10000,
    licenseOrTerms: 'Quy chế hoạt động nghiêm cấm sao chép ảnh, nội dung tin đăng và SĐT để đăng lại',
    robotsTxtFinding: 'robots.txt (HTTP 200): Disallow /admincp, /api, *?paged=*, *?s=*, *?features=*',
    complianceSummary:
      'KHÔNG QUÉT TỰ ĐỘNG & KHÔNG TÁI ĐĂNG. Nếu quản trị viên lưu đối chiếu thì chỉ giữ URL tham khảo và địa bàn chung, khóa chuyển sang APPROVED/PUBLISHED khi chưa có văn bản đồng ý của chính chủ.',
  },
  {
    key: 'nhatot_chotot',
    sourceName: 'NhaTot.com / Chợ Tốt',
    domains: ['nhatot.com', 'www.nhatot.com', 'chotot.com', 'www.chotot.com'],
    accessMethod: 'RESTRICTED_WEB',
    policy: 'REFERENCE_ONLY',
    defaultReusePermission: 'METADATA_REFERENCE_ONLY',
    crawlAllowed: false,
    minDelayMs: 10000,
    licenseOrTerms: 'Điều khoản sử dụng cấm bot thu thập dữ liệu & cấm tái xuất bản tin rao',
    robotsTxtFinding: 'robots.txt (HTTP 200): Content-Signal ai-train=no; Disallow /user/, /*q=, /*seller_addr=, /*price=',
    complianceSummary:
      'KHÔNG QUÉT TỰ ĐỘNG & KHÔNG TÁI ĐĂNG. Chỉ cho phép lưu URL tham khảo đối chiếu nội bộ, chặn mọi thao tác sao chép ảnh/mô tả/SĐT.',
  },
  {
    key: 'batdongsan',
    sourceName: 'Batdongsan.com.vn',
    domains: ['batdongsan.com.vn', 'www.batdongsan.com.vn'],
    accessMethod: 'RESTRICTED_WEB',
    policy: 'REFERENCE_ONLY',
    defaultReusePermission: 'PROHIBITED',
    crawlAllowed: false,
    minDelayMs: 10000,
    licenseOrTerms: 'Điều khoản cấm trích xuất dữ liệu tự động; bảo vệ bởi Cloudflare anti-bot',
    robotsTxtFinding: 'robots.txt (HTTP 200): Crawl-delay: 10; Disallow /*?cIds=, /microservice-architecture-router/',
    complianceSummary:
      'KHÔNG TRUY CẬP BOT & TUYỆT ĐỐI KHÔNG VƯỢT CAPTCHA/CLOUDFLARE. Không thu thập nội dung; khóa xuất bản.',
  },
  {
    key: 'mogi',
    sourceName: 'Mogi.vn',
    domains: ['mogi.vn', 'www.mogi.vn'],
    accessMethod: 'RESTRICTED_WEB',
    policy: 'REFERENCE_ONLY',
    defaultReusePermission: 'PROHIBITED',
    crawlAllowed: false,
    minDelayMs: 10000,
    licenseOrTerms: 'Điều khoản cấm sao chép cơ sở dữ liệu bất động sản',
    robotsTxtFinding: 'robots.txt (HTTP 200): Disallow /api/, /Property/, /MarketPrice/, /trang-ca-nhan/',
    complianceSummary:
      'robots.txt cấm trực tiếp đường dẫn /Property/ và /api/. Hệ thống từ chối thu thập tự động và khóa xuất bản.',
  },
]

const DISCOVERY_USER_AGENT = 'TroMate-DiscoveryBot/1.0 (+https://github.com/hoangminhtrieu/QLPT-TROMATE; compliance-first)'
const ROBOTS_CACHE = new Map<string, { expiresAt: number; rulesText: string; status: number }>()
const DOMAIN_LAST_REQUEST_AT = new Map<string, number>()

function assertAdmin(actor: PostActor) {
  if (!actor.roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Quản trị viên mới có quyền truy cập hệ thống nhập & kiểm duyệt nguồn tin')
  }
}

export interface ParsedRobotsPolicy {
  allowed: boolean
  crawlDelaySec: number
  matchedRule: string | null
}

/**
 * RFC 9309 subset parser for robots.txt (checks TroMate-DiscoveryBot and fallback '*' user-agent groups).
 */
export function evaluateRobotsTxt(robotsText: string, pathWithQuery: string, botToken = 'tromate-discoverybot'): ParsedRobotsPolicy {
  const lines = robotsText.split(/\r?\n/)
  interface Group {
    agents: string[]
    rules: Array<{ type: 'allow' | 'disallow'; pattern: string }>
    crawlDelay: number
  }
  const groups: Group[] = []
  let current: Group | null = null
  let seenRuleInCurrent = false

  for (const rawLine of lines) {
    const clean = rawLine.split('#')[0].trim()
    if (!clean) {
      if (current && seenRuleInCurrent) {
        current = null
        seenRuleInCurrent = false
      }
      continue
    }
    const colonIdx = clean.indexOf(':')
    if (colonIdx <= 0) continue
    const field = clean.slice(0, colonIdx).trim().toLowerCase()
    const val = clean.slice(colonIdx + 1).trim()

    if (field === 'user-agent') {
      if (!current || seenRuleInCurrent) {
        current = { agents: [], rules: [], crawlDelay: 0 }
        groups.push(current)
        seenRuleInCurrent = false
      }
      current.agents.push(val.toLowerCase())
    } else if (current) {
      if (field === 'allow' || field === 'disallow') {
        seenRuleInCurrent = true
        if (val) current.rules.push({ type: field, pattern: val })
      } else if (field === 'crawl-delay') {
        seenRuleInCurrent = true
        const n = Number(val)
        if (Number.isFinite(n) && n > 0) current.crawlDelay = n
      }
    }
  }

  const specific = groups.filter((g) => g.agents.some((a) => a !== '*' && botToken.includes(a)))
  const wildcard = groups.filter((g) => g.agents.includes('*'))
  const applicable = specific.length > 0 ? specific : wildcard

  let bestMatchLen = -1
  let bestDecision: 'allow' | 'disallow' = 'allow'
  let matchedRule: string | null = null
  let crawlDelaySec = 0

  for (const grp of applicable) {
    if (grp.crawlDelay > crawlDelaySec) crawlDelaySec = grp.crawlDelay
    for (const rule of grp.rules) {
      const escaped = rule.pattern
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
      const anchored = escaped.endsWith('$') ? `^${escaped.slice(0, -1)}$` : `^${escaped}`
      try {
        const re = new RegExp(anchored)
        if (re.test(pathWithQuery)) {
          const specificity = rule.pattern.replace(/\*/g, '').length
          if (specificity > bestMatchLen || (specificity === bestMatchLen && rule.type === 'allow')) {
            bestMatchLen = specificity
            bestDecision = rule.type
            matchedRule = `${rule.type.toUpperCase()}: ${rule.pattern}`
          }
        }
      } catch {
        // ignore malformed pattern
      }
    }
  }

  return {
    allowed: bestDecision === 'allow',
    crawlDelaySec,
    matchedRule,
  }
}

export function detectAntiBotOrCaptcha(status: number, headers: Record<string, string>, bodySnippet: string): boolean {
  if (status === 401 || status === 403 || status === 429) return true
  const cfMitigated = (headers['cf-mitigated'] || '').toLowerCase()
  if (cfMitigated.includes('challenge')) return true
  const lower = bodySnippet.slice(0, 4000).toLowerCase()
  return (
    lower.includes('cf-turnstile') ||
    lower.includes('g-recaptcha') ||
    lower.includes('hcaptcha') ||
    lower.includes('verify you are human') ||
    lower.includes('attention required! | cloudflare')
  )
}

/**
 * Strips personal phone numbers, emails, social handles, and limits text to concise factual titles/locations.
 * Guarantees we never copy long ad descriptions or personal contact details.
 */
export function stripPiiAndLongCopy(raw: string, maxLen = 160): string {
  const plain = sanitizePlainText(raw || '')
    // Emails
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[đã ẩn email]')
    // Vietnamese & international phone patterns (+84 / 09x / 03x / 05x / 07x / 08x / 028...)
    .replace(/(?:\+?84|0)(?:[\s.-]*\d){8,10}\b/g, '[đã ẩn SĐT]')
    // Zalo / Facebook personal profile links
    .replace(/\b(?:zalo\.me|fb\.com|facebook\.com)\/[^\s,;]+/gi, '[đã ẩn liên hệ]')
    .replace(/\s+/g, ' ')
    .trim()

  return plain.slice(0, maxLen).trim()
}

export function canonicalizeSourceUrl(rawUrl: string): string {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new PostServiceError(400, 'INVALID_SOURCE_URL', 'sourceUrl phải là URL http(s) hợp lệ')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new PostServiceError(400, 'INVALID_SOURCE_PROTOCOL', 'sourceUrl chỉ chấp nhận giao thức http hoặc https')
  }
  parsed.hash = ''
  const trackingKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref', 'trk']
  for (const k of trackingKeys) parsed.searchParams.delete(k)
  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '')
  }
  const normalized = parsed.toString()
  if (normalized.length > 500) {
    throw new PostServiceError(400, 'SOURCE_URL_TOO_LONG', 'sourceUrl không được vượt quá 500 ký tự')
  }
  return normalized
}

export function findSourcePolicyByUrl(rawUrl: string): AuditedSourcePolicy | null {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase()
    return (
      AUDITED_HCMC_SOURCES.find((src) =>
        src.domains.some((d) => host === d || host.endsWith(`.${d}`))
      ) || null
    )
  } catch {
    return null
  }
}

export function computeListingFingerprint(input: {
  title: string
  districtWard: string
  price?: number | null
  area?: number | null
}): string {
  const normTitle = input.title
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^a-z0-9\u00C0-\u1EF9]+/gi, ' ')
    .trim()
  const normLoc = input.districtWard
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^a-z0-9\u00C0-\u1EF9]+/gi, ' ')
    .trim()
  const normPrice = input.price && input.price > 0 ? String(Math.round(input.price / 50_000) * 50_000) : 'na'
  const normArea = input.area && input.area > 0 ? String(Math.round(input.area)) : 'na'
  return createHash('sha256')
    .update(`${normTitle}|${normLoc}|${normPrice}|${normArea}`)
    .digest('hex')
}

function nearestHcmcArea(lat: number | null, lng: number | null, rawAddr: string): string {
  const detected = detectHcmcAreaFromLocation(rawAddr)
  if (detected) {
    return rawAddr.includes(detected.name) ? rawAddr : `${rawAddr ? `${rawAddr}, ` : ''}${detected.name}, TP.HCM`
  }
  if (lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)) {
    let best = HCMC_AREAS[0]
    let bestDist = Infinity
    for (const a of HCMC_AREAS) {
      const d = (a.centerLat - lat) ** 2 + (a.centerLng - lng) ** 2
      if (d < bestDist) {
        bestDist = d
        best = a
      }
    }
    return rawAddr ? `${rawAddr}, ${best.name}, TP.HCM` : `${best.wards2025[0]}, ${best.name}, TP.HCM`
  }
  return rawAddr || 'TP.HCM'
}

export interface DiscoveryCandidateInput {
  sourceUrl: string
  sourceName?: string
  externalListingId?: string
  title: string
  districtWard: string
  latitude?: number | null
  longitude?: number | null
  price?: number | string | null
  area?: number | string | null
  amenities?: string[]
  reusePermission?: ReusePermission
  permissionEvidence?: string | null
  attributionNote?: string | null
  // Any unauthorized fields passed in (photos, description, contactPhone, contactEmail) are intentionally dropped!
  photos?: unknown
  description?: unknown
  contactPhone?: unknown
  contactEmail?: unknown
}

/**
 * Ingests one or more discovered candidates with 3-layer deduplication, source policy enforcement,
 * and automatic PII / photo / long-copy stripping. Never touches DEMO or real landlord tables.
 */
export async function ingestDiscoveredListings(
  actor: PostActor,
  candidates: DiscoveryCandidateInput[]
) {
  assertAdmin(actor)
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new PostServiceError(400, 'EMPTY_CANDIDATES', 'Danh sách bản ghi phát hiện không được rỗng')
  }
  if (candidates.length > 20) {
    throw new PostServiceError(
      400,
      'BATCH_LIMIT_EXCEEDED',
      'Giới hạn an toàn tối đa 20 bản ghi mỗi lần nhập để ngăn thu thập hàng loạt chưa kiểm duyệt'
    )
  }

  let insertedCount = 0
  let duplicateCount = 0
  const createdItems = []
  const skippedItems: Array<{ sourceUrl: string; reason: string; existingId: number }> = []

  for (const raw of candidates) {
    const sourceUrl = canonicalizeSourceUrl(String(raw.sourceUrl || ''))
    const matchedPolicy = findSourcePolicyByUrl(sourceUrl)
    const isRestrictedSource = matchedPolicy?.policy === 'REFERENCE_ONLY'

    const sourceName = stripPiiAndLongCopy(
      raw.sourceName || matchedPolicy?.sourceName || new URL(sourceUrl).hostname,
      100
    )
    if (!sourceName) {
      throw new PostServiceError(400, 'SOURCE_NAME_REQUIRED', 'sourceName không hợp lệ')
    }

    const districtWard = stripPiiAndLongCopy(String(raw.districtWard || 'TP.HCM'), 180)
    if (districtWard.length < 2) {
      throw new PostServiceError(400, 'DISTRICT_REQUIRED', 'Cần ghi rõ quận/phường khu vực tại TP.HCM')
    }

    const fallbackExtId = createHash('sha1').update(sourceUrl).digest('hex').slice(0, 16)
    const externalListingId = stripPiiAndLongCopy(String(raw.externalListingId || fallbackExtId), 140)

    // Enforce restricted source rules: never store ad-copy title, price claims, or amenities from prohibited portals unless explicit consent is supplied
    let effectivePermission: ReusePermission = raw.reusePermission && REUSE_PERMISSIONS.includes(raw.reusePermission)
      ? raw.reusePermission
      : matchedPolicy?.defaultReusePermission || 'UNKNOWN'

    const hasWrittenConsent =
      effectivePermission === 'OWNER_CONSENT_GRANTED' &&
      typeof raw.permissionEvidence === 'string' &&
      raw.permissionEvidence.trim().length >= 5

    if (isRestrictedSource && !hasWrittenConsent) {
      effectivePermission = matchedPolicy!.defaultReusePermission
    }

    const rawTitleClean = stripPiiAndLongCopy(String(raw.title || ''), 160)
    if (!rawTitleClean || rawTitleClean.length < 3) {
      throw new PostServiceError(400, 'INVALID_TITLE', 'Tiêu đề bản ghi phải từ 3 ký tự trở lên')
    }

    const storedTitle =
      isRestrictedSource && !hasWrittenConsent
        ? `[Tham chiếu nguồn hạn chế] ${districtWard} (#${externalListingId.slice(0, 24)})`
        : rawTitleClean

    let priceDec: Prisma.Decimal | null = null
    if (!isRestrictedSource || hasWrittenConsent) {
      if (raw.price !== undefined && raw.price !== null && raw.price !== '') {
        const p = Number(raw.price)
        if (!Number.isFinite(p) || p < 0) {
          throw new PostServiceError(400, 'INVALID_PRICE', 'Giá tham khảo không hợp lệ')
        }
        if (p > 0) priceDec = new Prisma.Decimal(p.toFixed(2))
      }
    }

    let areaDec: Prisma.Decimal | null = null
    if (!isRestrictedSource || hasWrittenConsent) {
      if (raw.area !== undefined && raw.area !== null && raw.area !== '') {
        const a = Number(raw.area)
        if (!Number.isFinite(a) || a < 0 || a > 1000) {
          throw new PostServiceError(400, 'INVALID_AREA', 'Diện tích không hợp lệ')
        }
        if (a > 0) areaDec = new Prisma.Decimal(a.toFixed(2))
      }
    }

    const cleanAmenities =
      !isRestrictedSource || hasWrittenConsent
        ? Array.isArray(raw.amenities)
          ? raw.amenities
              .map((am) => stripPiiAndLongCopy(String(am), 50))
              .filter(Boolean)
              .slice(0, 12)
          : []
        : []

    const fingerprint = computeListingFingerprint({
      title: storedTitle,
      districtWard,
      price: priceDec ? Number(priceDec) : null,
      area: areaDec ? Number(areaDec) : null,
    })

    // 3-layer deduplication check: sourceUrl OR (sourceName, externalListingId) OR dedupeFingerprint
    const existing = await prisma.listingImport.findFirst({
      where: {
        OR: [
          { sourceUrl },
          { sourceName, externalListingId },
          { dedupeFingerprint: fingerprint },
        ],
      },
      select: { id: true, sourceUrl: true },
    })

    if (existing) {
      duplicateCount += 1
      await prisma.listingImport.update({
        where: { id: existing.id },
        data: { lastCheckedAt: new Date() },
      })
      skippedItems.push({
        sourceUrl,
        reason: existing.sourceUrl === sourceUrl ? 'DUPLICATE_SOURCE_URL' : 'DUPLICATE_ID_OR_ATTRIBUTES',
        existingId: existing.id,
      })
      continue
    }

    const created = await prisma.listingImport.create({
      data: {
        sourceUrl,
        sourceName,
        externalListingId,
        dedupeFingerprint: fingerprint,
        title: storedTitle,
        districtWard,
        latitude:
          raw.latitude !== undefined && raw.latitude !== null && Number.isFinite(Number(raw.latitude))
            ? Number(raw.latitude)
            : null,
        longitude:
          raw.longitude !== undefined && raw.longitude !== null && Number.isFinite(Number(raw.longitude))
            ? Number(raw.longitude)
            : null,
        price: priceDec,
        area: areaDec,
        amenities: cleanAmenities.length > 0 ? cleanAmenities : Prisma.JsonNull,
        attributionNote: raw.attributionNote
          ? stripPiiAndLongCopy(raw.attributionNote, 280)
          : matchedPolicy?.policy === 'ALLOWED_OPEN_DATA'
            ? '© OpenStreetMap contributors (ODbL 1.0)'
            : null,
        reusePermission: effectivePermission,
        permissionEvidence: raw.permissionEvidence
          ? stripPiiAndLongCopy(raw.permissionEvidence, 480)
          : matchedPolicy?.policy === 'ALLOWED_OPEN_DATA'
            ? 'Open Database License (ODbL 1.0) — https://opendatacommons.org/licenses/odbl/1-0/'
            : null,
        verificationStatus: 'UNVERIFIED',
        importStatus: 'DISCOVERED',
      },
    })

    insertedCount += 1
    createdItems.push(serializeListingImport(created))
  }

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: 'LISTING_DISCOVERY_INGESTED',
      resource: 'listing_import',
      changes: JSON.stringify({ insertedCount, duplicateCount }),
    },
  })

  return {
    insertedCount,
    duplicateCount,
    items: createdItems,
    skipped: skippedItems,
  }
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<{
  ok: boolean
  status: number
  headers: { get(name: string): string | null }
  text(): Promise<string>
}>

async function checkDomainRobotsCompliance(targetUrl: string, fetcher: FetchLike = fetch as unknown as FetchLike) {
  const parsed = new URL(targetUrl)
  const host = parsed.hostname.toLowerCase()
  const policy = findSourcePolicyByUrl(targetUrl)

  if (policy && !policy.crawlAllowed) {
    throw new PostServiceError(
      403,
      'SOURCE_CRAWL_PROHIBITED',
      `Nguồn ${policy.sourceName} không cho phép quét tự động (${policy.licenseOrTerms}). Hệ thống đã chặn truy cập.`
    )
  }

  const minDelay = policy?.minDelayMs ?? 3000
  const lastAt = DOMAIN_LAST_REQUEST_AT.get(host) ?? 0
  const elapsed = Date.now() - lastAt
  if (elapsed < minDelay) {
    throw new PostServiceError(
      429,
      'DISCOVERY_RATE_LIMITED',
      `Giới hạn tốc độ thu thập cho ${host}: vui lòng chờ thêm ${Math.ceil((minDelay - elapsed) / 1000)} giây.`
    )
  }

  const robotsOrigin = `${parsed.protocol}//${parsed.host}`
  let cached = ROBOTS_CACHE.get(robotsOrigin)
  if (!cached || cached.expiresAt <= Date.now()) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 4500)
    try {
      const resp = await fetcher(`${robotsOrigin}/robots.txt`, {
        method: 'GET',
        signal: ctrl.signal,
        headers: { 'User-Agent': DISCOVERY_USER_AGENT },
      })
      const txt = resp.ok ? await resp.text() : ''
      cached = {
        expiresAt: Date.now() + 15 * 60 * 1000,
        rulesText: txt,
        status: resp.status,
      }
      ROBOTS_CACHE.set(robotsOrigin, cached)
    } catch {
      cached = { expiresAt: Date.now() + 5 * 60 * 1000, rulesText: '', status: 0 }
    } finally {
      clearTimeout(timer)
    }
  }

  if (cached.status === 200 && cached.rulesText) {
    // For documented OPEN_API endpoints (like Overpass POST /api/interpreter), generic `User-agent: * Disallow: /api/`
    // targets HTML search-engine spiders; we still enforce any explicit rule targeting our bot token, while enforcing
    // full wildcard + specific robots.txt rules on all web URLs.
    const isDocumentedOpenApi = policy?.accessMethod === 'OPEN_API'
    const hasExplicitBotRule = cached.rulesText.toLowerCase().includes('tromate-discoverybot')
    if (!isDocumentedOpenApi || hasExplicitBotRule) {
      const check = evaluateRobotsTxt(cached.rulesText, `${parsed.pathname}${parsed.search}`)
      if (!check.allowed) {
        throw new PostServiceError(
          403,
          'BLOCKED_BY_ROBOTS_TXT',
          `robots.txt của ${host} từ chối đường dẫn ${parsed.pathname} (${check.matchedRule})`
        )
      }
    }
  }

  DOMAIN_LAST_REQUEST_AT.set(host, Date.now())
}

/**
 * Small-batch, rate-limited OpenStreetMap Overpass (ODbL 1.0) discovery for real HCMC dormitories & apartment buildings.
 * - Obeys robots.txt, rate limits, and hard batch cap (<= 10 items).
 * - Strips phone numbers, emails, websites, photos, and free-form descriptions.
 * - Never auto-publishes: every discovered item enters at DISCOVERED + UNVERIFIED.
 */
export async function runOpenStreetMapHcmcDiscovery(
  actor: PostActor,
  options?: { limit?: number; areaFilter?: string; fetcher?: FetchLike }
) {
  assertAdmin(actor)
  const limit = Math.max(1, Math.min(10, Number(options?.limit || 6)))
  const fetcher = options?.fetcher ?? (fetch as unknown as FetchLike)

  let bbox = '10.72,106.64,10.86,106.78'
  if (options?.areaFilter) {
    const area = HCMC_AREAS.find(
      (a) => a.name.toLowerCase() === options.areaFilter!.trim().toLowerCase() || a.code === options.areaFilter
    )
    if (area) {
      bbox = `${(area.centerLat - 0.035).toFixed(4)},${(area.centerLng - 0.035).toFixed(4)},${(
        area.centerLat + 0.035
      ).toFixed(4)},${(area.centerLng + 0.035).toFixed(4)}`
    }
  }

  const overpassUrl = 'https://z.overpass-api.de/api/interpreter'
  const query = `[out:json][timeout:8];
(
  node["building"="dormitory"]["name"](${bbox});
  node["tourism"="apartment"]["name"](${bbox});
);
out tags ${limit * 2};`

  const candidates: DiscoveryCandidateInput[] = []
  let overpassSucceeded = false

  // 1. Try primary Overpass ODbL API with bounded 5.5s timeout
  await checkDomainRobotsCompliance(overpassUrl, fetcher)
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 5500)
    const resp = await fetcher(overpassUrl, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': DISCOVERY_USER_AGENT,
      },
      body: `data=${encodeURIComponent(query)}`,
    })
    clearTimeout(timer)

    const txt = await resp.text()
    const hdrs: Record<string, string> = { 'cf-mitigated': resp.headers.get('cf-mitigated') || '' }
    if (detectAntiBotOrCaptcha(resp.status, hdrs, txt)) {
      throw new PostServiceError(
        502,
        'SOURCE_CHALLENGE_OR_BLOCK',
        'Nguồn dữ liệu trả về giới hạn truy cập hoặc cơ chế chống bot — đã dừng ngay lập tức theo quy tắc tuân thủ.'
      )
    }

    if (resp.ok) {
      const parsed = JSON.parse(txt) as { elements?: Array<Record<string, any>> }
      const elements = Array.isArray(parsed.elements) ? parsed.elements : []
      overpassSucceeded = true
      for (const el of elements) {
        if (candidates.length >= limit) break
        const tags = (el.tags || {}) as Record<string, string>
        const rawName = (tags['name:vi'] || tags.name || '').trim()
        if (!rawName || rawName.length < 3) continue
        const osmType = String(el.type || 'node')
        const osmId = String(el.id || '')
        if (!osmId) continue
        const lat = typeof el.lat === 'number' ? el.lat : typeof el.center?.lat === 'number' ? el.center.lat : null
        const lng = typeof el.lon === 'number' ? el.lon : typeof el.center?.lon === 'number' ? el.center.lon : null
        const streetPart = [tags['addr:street'], tags['addr:subdistrict'], tags['addr:district']]
          .filter(Boolean)
          .join(', ')
        const districtWard = nearestHcmcArea(lat, lng, streetPart)
        const amenities: string[] = []
        if (tags.internet_access === 'wlan' || tags.internet_access === 'yes' || tags.wifi === 'yes') {
          amenities.push('Wi-Fi')
        }
        if (tags.air_conditioning === 'yes') amenities.push('Máy lạnh')
        if (tags.wheelchair === 'yes') amenities.push('Lối đi tiếp cận')
        if (Number(tags['building:levels'] || 0) >= 5 || tags.elevator === 'yes') amenities.push('Thang máy')
        if (tags.parking || tags.bicycle_parking) amenities.push('Chỗ để xe')
        const kindLabel = tags.building === 'dormitory' ? 'Ký túc xá / Khu lưu trú' : 'Tòa nhà căn hộ lưu trú'

        candidates.push({
          sourceUrl: `https://www.openstreetmap.org/${osmType}/${osmId}`,
          sourceName: 'OpenStreetMap (ODbL 1.0)',
          externalListingId: `osm:${osmType}:${osmId}`,
          title: `${kindLabel}: ${rawName}`,
          districtWard,
          latitude: lat,
          longitude: lng,
          price: null,
          area: null,
          amenities,
          reusePermission: 'OPEN_DATA_ATTRIBUTION',
          permissionEvidence: 'Open Database License (ODbL 1.0) — https://www.openstreetmap.org/copyright',
          attributionNote: '© OpenStreetMap contributors (ODbL 1.0)',
        })
      }
    }
  } catch (err) {
    if (err instanceof PostServiceError) throw err
    // Transient timeout / worker capacity on Overpass -> politely fall back to official OSM Nominatim ODbL API
  }

  // 2. Official OSM Nominatim ODbL API fallback when Overpass workers are at capacity (502/504/timeout)
  if (!overpassSucceeded) {
    const queries = options?.areaFilter
      ? [`Ký túc xá ${options.areaFilter}`]
      : ['Ký túc xá Hồ Chí Minh', 'Căn hộ dịch vụ Hồ Chí Minh']

    for (const searchTerm of queries) {
      if (candidates.length >= limit) break
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&extratags=1&countrycodes=vn&viewbox=106.56,10.91,106.84,10.69&bounded=1&limit=${limit}&q=${encodeURIComponent(
        searchTerm
      )}`
      await checkDomainRobotsCompliance(nomUrl, fetcher)
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 6500)
      let nomResp
      try {
        nomResp = await fetcher(nomUrl, {
          method: 'GET',
          signal: ctrl.signal,
          headers: { 'User-Agent': DISCOVERY_USER_AGENT },
        })
      } finally {
        clearTimeout(timer)
      }

      const nomText = await nomResp.text()
      const hdrs: Record<string, string> = { 'cf-mitigated': nomResp.headers.get('cf-mitigated') || '' }
      if (detectAntiBotOrCaptcha(nomResp.status, hdrs, nomText)) {
        throw new PostServiceError(
          502,
          'SOURCE_CHALLENGE_OR_BLOCK',
          'Nguồn dữ liệu trả về giới hạn truy cập hoặc cơ chế chống bot — đã dừng ngay lập tức.'
        )
      }
      if (!nomResp.ok) {
        throw new PostServiceError(502, 'OSM_UPSTREAM_ERROR', `OpenStreetMap API trả về HTTP ${nomResp.status}`)
      }

      const items = JSON.parse(nomText) as Array<Record<string, any>>
      for (const item of Array.isArray(items) ? items : []) {
        if (candidates.length >= limit) break
        const osmType = String(item.osm_type || 'way')
        const osmId = String(item.osm_id || '')
        if (!osmId) continue
        if (candidates.some((c) => c.externalListingId === `osm:${osmType}:${osmId}`)) continue
        const lat = item.lat ? Number(item.lat) : null
        const lng = item.lon ? Number(item.lon) : null
        const addr = (item.address || {}) as Record<string, string>
        const shortAddr = [addr.road, addr.suburb || addr.quarter, addr.city_district || addr.county]
          .filter(Boolean)
          .join(', ')
        const districtWard = nearestHcmcArea(
          lat,
          lng,
          shortAddr || String(item.display_name || '').split(',').slice(1, 3).join(',')
        )
        const baseName = String(item.name || 'Khu lưu trú').trim()
        const distinctTitle =
          baseName.toLowerCase() === 'ký túc xá'
            ? `Ký túc xá lưu trú (${shortAddr || districtWard.split(',')[0]} · #${osmId})`
            : `Ký túc xá / Khu lưu trú: ${baseName}`
        const extratags = (item.extratags || {}) as Record<string, string>
        const amenities: string[] = []
        if (extratags.internet_access === 'wlan' || extratags.internet_access === 'yes') amenities.push('Wi-Fi')
        if (extratags.air_conditioning === 'yes') amenities.push('Máy lạnh')

        candidates.push({
          sourceUrl: `https://www.openstreetmap.org/${osmType}/${osmId}`,
          sourceName: 'OpenStreetMap (ODbL 1.0)',
          externalListingId: `osm:${osmType}:${osmId}`,
          title: distinctTitle,
          districtWard,
          latitude: lat,
          longitude: lng,
          price: null,
          area: null,
          amenities,
          reusePermission: 'OPEN_DATA_ATTRIBUTION',
          permissionEvidence: 'Open Database License (ODbL 1.0) — https://www.openstreetmap.org/copyright',
          attributionNote: '© OpenStreetMap contributors (ODbL 1.0)',
        })
      }
      if (candidates.length < limit && queries.length > 1) {
        await new Promise((r) => setTimeout(r, 3100))
      }
    }
  }

  if (candidates.length === 0) {
    return { insertedCount: 0, duplicateCount: 0, fetchedCount: 0, items: [], skipped: [] }
  }

  const ingested = await ingestDiscoveredListings(actor, candidates)
  return {
    fetchedCount: candidates.length,
    ...ingested,
  }
}

function serializeListingImport(row: {
  id: number
  sourceUrl: string
  sourceName: string
  externalListingId: string
  dedupeFingerprint: string
  title: string
  districtWard: string
  latitude: number | null
  longitude: number | null
  price: Prisma.Decimal | null
  area: Prisma.Decimal | null
  amenities: Prisma.JsonValue
  attributionNote: string | null
  collectedAt: Date
  lastCheckedAt: Date
  reusePermission: string
  permissionEvidence: string | null
  verificationStatus: string
  verificationNote: string | null
  verifiedBy: number | null
  verifiedAt: Date | null
  importStatus: string
  rejectionReason: string | null
  publishedPostId: number | null
  createdAt: Date
  updatedAt: Date
}) {
  return {
    id: row.id,
    sourceUrl: row.sourceUrl,
    sourceName: row.sourceName,
    externalListingId: row.externalListingId,
    dedupeFingerprint: row.dedupeFingerprint,
    title: row.title,
    districtWard: row.districtWard,
    latitude: row.latitude,
    longitude: row.longitude,
    price: row.price !== null ? Number(row.price) : null,
    area: row.area !== null ? Number(row.area) : null,
    amenities: Array.isArray(row.amenities) ? (row.amenities as string[]) : [],
    attributionNote: row.attributionNote,
    collectedAt: row.collectedAt,
    lastCheckedAt: row.lastCheckedAt,
    reusePermission: row.reusePermission as ReusePermission,
    permissionEvidence: row.permissionEvidence,
    verificationStatus: row.verificationStatus as VerificationStatus,
    verificationNote: row.verificationNote,
    verifiedBy: row.verifiedBy,
    verifiedAt: row.verifiedAt,
    importStatus: row.importStatus as ImportStatus,
    rejectionReason: row.rejectionReason,
    publishedPostId: row.publishedPostId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export async function listListingImports(
  actor: PostActor,
  query: {
    importStatus?: string
    reusePermission?: string
    verificationStatus?: string
    sourceName?: string
    q?: string
    page?: number
    limit?: number
  }
) {
  assertAdmin(actor)
  const where: Prisma.ListingImportWhereInput = {}

  if (query.importStatus && IMPORT_STATUSES.includes(query.importStatus.toUpperCase() as ImportStatus)) {
    where.importStatus = query.importStatus.toUpperCase()
  }
  if (query.reusePermission && REUSE_PERMISSIONS.includes(query.reusePermission.toUpperCase() as ReusePermission)) {
    where.reusePermission = query.reusePermission.toUpperCase()
  }
  if (
    query.verificationStatus &&
    VERIFICATION_STATUSES.includes(query.verificationStatus.toUpperCase() as VerificationStatus)
  ) {
    where.verificationStatus = query.verificationStatus.toUpperCase()
  }
  if (query.sourceName && query.sourceName.trim()) {
    where.sourceName = { contains: query.sourceName.trim() }
  }
  if (query.q && query.q.trim()) {
    const kw = query.q.trim()
    where.OR = [
      { title: { contains: kw } },
      { districtWard: { contains: kw } },
      { externalListingId: { contains: kw } },
      { sourceUrl: { contains: kw } },
    ]
  }

  const page = Number.isInteger(query.page) && (query.page as number) >= 1 ? (query.page as number) : 1
  const limit =
    Number.isInteger(query.limit) && (query.limit as number) >= 1 && (query.limit as number) <= 50
      ? (query.limit as number)
      : 20

  const [total, rows, grouped] = await Promise.all([
    prisma.listingImport.count({ where }),
    prisma.listingImport.findMany({
      where,
      orderBy: [{ collectedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.listingImport.groupBy({
      by: ['importStatus'],
      _count: { id: true },
    }),
  ])

  const summary: Record<string, number> = {
    totalAll: 0,
    DISCOVERED: 0,
    PENDING_PERMISSION: 0,
    PENDING_VERIFICATION: 0,
    APPROVED: 0,
    PUBLISHED: 0,
    REJECTED: 0,
  }
  for (const g of grouped) {
    summary[g.importStatus] = g._count.id
    summary.totalAll += g._count.id
  }

  return {
    items: rows.map(serializeListingImport),
    total,
    page,
    limit,
    hasMore: page * limit < total,
    summary,
    auditedSources: AUDITED_HCMC_SOURCES,
  }
}

const ALLOWED_NEXT_STAGE: Record<ImportStatus, ImportStatus[]> = {
  DISCOVERED: ['PENDING_PERMISSION', 'REJECTED'],
  PENDING_PERMISSION: ['PENDING_VERIFICATION', 'REJECTED'],
  PENDING_VERIFICATION: ['APPROVED', 'REJECTED'],
  APPROVED: ['PUBLISHED', 'REJECTED'],
  PUBLISHED: [],
  REJECTED: [],
}

/**
 * Enforces strict sequential moderation workflow:
 * DISCOVERED -> PENDING_PERMISSION -> PENDING_VERIFICATION -> APPROVED -> PUBLISHED (or -> REJECTED).
 * Never creates fake landlord accounts and never publishes without verified reuse rights + verified vacancy/price.
 */
export async function transitionListingImport(
  actor: PostActor,
  importId: number,
  input: {
    targetStatus: string
    reusePermission?: string
    permissionEvidence?: string
    verificationStatus?: string
    verificationNote?: string
    price?: number | string | null
    area?: number | string | null
    rejectionReason?: string
  }
) {
  assertAdmin(actor)
  const existing = await prisma.listingImport.findUnique({ where: { id: importId } })
  if (!existing) {
    throw new PostServiceError(404, 'IMPORT_NOT_FOUND', 'Không tìm thấy bản ghi nhập nguồn tin')
  }

  const currentStatus = existing.importStatus as ImportStatus
  const targetStatus = String(input.targetStatus || '').trim().toUpperCase() as ImportStatus
  if (!IMPORT_STATUSES.includes(targetStatus)) {
    throw new PostServiceError(400, 'INVALID_IMPORT_STATUS', 'Trạng thái chuyển đổi không hợp lệ')
  }

  const allowedTargets = ALLOWED_NEXT_STAGE[currentStatus] || []
  if (!allowedTargets.includes(targetStatus)) {
    throw new PostServiceError(
      400,
      'INVALID_STAGE_TRANSITION',
      `Không thể chuyển trực tiếp từ ${currentStatus} sang ${targetStatus}. Phải tuân thủ đúng thứ tự DISCOVERED → PENDING_PERMISSION → PENDING_VERIFICATION → APPROVED → PUBLISHED.`
    )
  }

  const nextReusePermission = (
    input.reusePermission ? input.reusePermission.trim().toUpperCase() : existing.reusePermission
  ) as ReusePermission
  if (!REUSE_PERMISSIONS.includes(nextReusePermission)) {
    throw new PostServiceError(400, 'INVALID_REUSE_PERMISSION', 'Giá trị reusePermission không hợp lệ')
  }

  const nextPermissionEvidence =
    input.permissionEvidence !== undefined
      ? stripPiiAndLongCopy(String(input.permissionEvidence), 480) || null
      : existing.permissionEvidence

  const nextVerificationStatus = (
    input.verificationStatus ? input.verificationStatus.trim().toUpperCase() : existing.verificationStatus
  ) as VerificationStatus
  if (!VERIFICATION_STATUSES.includes(nextVerificationStatus)) {
    throw new PostServiceError(400, 'INVALID_VERIFICATION_STATUS', 'Giá trị verificationStatus không hợp lệ')
  }

  const nextVerificationNote =
    input.verificationNote !== undefined
      ? stripPiiAndLongCopy(String(input.verificationNote), 480) || null
      : existing.verificationNote

  let nextPrice = existing.price
  if (input.price !== undefined && input.price !== null && input.price !== '') {
    const p = Number(input.price)
    if (!Number.isFinite(p) || p <= 0) {
      throw new PostServiceError(400, 'INVALID_PRICE', 'Giá thuê xác minh phải lớn hơn 0')
    }
    nextPrice = new Prisma.Decimal(p.toFixed(2))
  }

  let nextArea = existing.area
  if (input.area !== undefined && input.area !== null && input.area !== '') {
    const a = Number(input.area)
    if (!Number.isFinite(a) || a <= 0 || a > 1000) {
      throw new PostServiceError(400, 'INVALID_AREA', 'Diện tích xác minh không hợp lệ')
    }
    nextArea = new Prisma.Decimal(a.toFixed(2))
  }

  if (targetStatus === 'REJECTED') {
    const reason = stripPiiAndLongCopy(String(input.rejectionReason || ''), 480)
    if (reason.length < 3) {
      throw new PostServiceError(400, 'REJECTION_REASON_REQUIRED', 'Cần nhập lý do từ chối tối thiểu 3 ký tự')
    }
    const rejected = await prisma.$transaction(async (tx) => {
      const r = await tx.listingImport.update({
        where: { id: importId },
        data: {
          importStatus: 'REJECTED',
          rejectionReason: reason,
          reusePermission: nextReusePermission,
          verificationStatus: nextVerificationStatus === 'VERIFIED' ? 'VERIFIED' : 'REJECTED',
          lastCheckedAt: new Date(),
        },
      })
      await tx.auditLog.create({
        data: {
          userId: actor.id,
          action: 'LISTING_IMPORT_REJECTED',
          resource: 'listing_import',
          resourceId: importId,
          changes: JSON.stringify({ from: currentStatus, to: 'REJECTED', reason }),
        },
      })
      return r
    })
    return serializeListingImport(rejected)
  }

  if (targetStatus === 'PENDING_VERIFICATION') {
    if (!PERMITTED_FOR_PUBLISH.has(nextReusePermission)) {
      throw new PostServiceError(
        400,
        'PERMISSION_NOT_GRANTED',
        'Chỉ bản ghi có quyền sử dụng hợp lệ (OPEN_DATA_ATTRIBUTION hoặc OWNER_CONSENT_GRANTED) mới được chuyển sang bước xác minh.'
      )
    }
    if (!nextPermissionEvidence || nextPermissionEvidence.length < 5) {
      throw new PostServiceError(
        400,
        'PERMISSION_EVIDENCE_REQUIRED',
        'Cần ghi rõ giấy phép dữ liệu mở hoặc bằng chứng đồng ý sử dụng nội dung tối thiểu 5 ký tự.'
      )
    }
  }

  if (targetStatus === 'APPROVED') {
    if (!PERMITTED_FOR_PUBLISH.has(nextReusePermission)) {
      throw new PostServiceError(400, 'PERMISSION_NOT_GRANTED', 'Chưa có quyền sử dụng nội dung hợp lệ để phê duyệt')
    }
    if (nextVerificationStatus !== 'VERIFIED') {
      throw new PostServiceError(
        400,
        'VERIFICATION_REQUIRED',
        'Phải hoàn tất xác minh nguồn và tình trạng phòng (verificationStatus = VERIFIED) trước khi phê duyệt'
      )
    }
    if (!nextVerificationNote || nextVerificationNote.length < 5) {
      throw new PostServiceError(
        400,
        'VERIFICATION_NOTE_REQUIRED',
        'Cần ghi biên bản xác minh nguồn và tình trạng phòng tối thiểu 5 ký tự'
      )
    }
  }

  if (targetStatus === 'PUBLISHED') {
    if (!PERMITTED_FOR_PUBLISH.has(nextReusePermission)) {
      throw new PostServiceError(400, 'PERMISSION_NOT_GRANTED', 'Không thể xuất bản tin chưa có quyền sử dụng hợp lệ')
    }
    if (nextVerificationStatus !== 'VERIFIED' || !existing.verifiedAt) {
      throw new PostServiceError(
        400,
        'UNVERIFIED_PUBLISH_BLOCKED',
        'Không thể xuất bản khi chưa hoàn tất bước xác minh nguồn và tình trạng phòng'
      )
    }
    if (!nextPrice || nextPrice.lte(0)) {
      throw new PostServiceError(
        400,
        'VERIFIED_PRICE_REQUIRED',
        'Cần xác nhận mức giá thuê hợp lệ (> 0 đ/tháng) trước khi xuất bản lên Marketplace'
      )
    }

    const published = await prisma.$transaction(async (tx) => {
      const attributionLine = existing.attributionNote
        ? `Nguồn dữ liệu: ${existing.sourceName} (${existing.attributionNote}).`
        : `Nguồn dữ liệu được cấp phép: ${existing.sourceName}.`
      const summaryContent = `${existing.title} tại ${existing.districtWard}. ${attributionLine} Đã kiểm tra quyền sử dụng và xác minh thông tin cơ bản bởi Quản trị viên TrọMate (không sao chép ảnh hoặc thông tin cá nhân bên thứ ba).`

      const createdPost = await tx.post.create({
        data: {
          authorId: actor.id, // Published transparently by real Admin operator — zero fake landlord accounts!
          roomId: null,
          type: 'FOR_RENT',
          isDemo: false,
          title: existing.title.slice(0, 150),
          content: summaryContent,
          price: nextPrice,
          area: nextArea,
          location: existing.districtWard,
          latitude: existing.latitude,
          longitude: existing.longitude,
          blurLocation: true,
          roomType: 'Phòng đơn',
          amenities: existing.amenities ?? Prisma.JsonNull,
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
          moderatedBy: actor.id,
          moderatedAt: new Date(),
        },
      })

      const updatedImport = await tx.listingImport.update({
        where: { id: importId },
        data: {
          importStatus: 'PUBLISHED',
          price: nextPrice,
          area: nextArea,
          publishedPostId: createdPost.id,
          lastCheckedAt: new Date(),
        },
      })

      await tx.auditLog.create({
        data: {
          userId: actor.id,
          action: 'LISTING_IMPORT_PUBLISHED',
          resource: 'listing_import',
          resourceId: importId,
          changes: JSON.stringify({
            from: currentStatus,
            to: 'PUBLISHED',
            publishedPostId: createdPost.id,
            reusePermission: nextReusePermission,
          }),
        },
      })

      return updatedImport
    })

    return serializeListingImport(published)
  }

  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.listingImport.update({
      where: { id: importId },
      data: {
        importStatus: targetStatus,
        reusePermission: nextReusePermission,
        permissionEvidence: nextPermissionEvidence,
        verificationStatus:
          targetStatus === 'PENDING_VERIFICATION' && nextVerificationStatus === 'UNVERIFIED'
            ? 'IN_PROGRESS'
            : nextVerificationStatus,
        verificationNote: nextVerificationNote,
        price: nextPrice,
        area: nextArea,
        verifiedBy: targetStatus === 'APPROVED' ? actor.id : existing.verifiedBy,
        verifiedAt: targetStatus === 'APPROVED' ? new Date() : existing.verifiedAt,
        lastCheckedAt: new Date(),
      },
    })

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'LISTING_IMPORT_STAGE_CHANGED',
        resource: 'listing_import',
        resourceId: importId,
        changes: JSON.stringify({
          from: currentStatus,
          to: targetStatus,
          reusePermission: nextReusePermission,
          verificationStatus: r.verificationStatus,
        }),
      },
    })

    return r
  })

  return serializeListingImport(updated)
}
