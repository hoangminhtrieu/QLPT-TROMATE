import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'
import { isDemoModeEnabled } from '../utils/demoMode.js'
import { PostActor, PostServiceError, sanitizePlainText } from './postService.js'
import { estimatePostTrueRent } from './trueRentService.js'
import { getPostTrustPassport } from './trustPassportService.js'

function fmtVnd(val: Prisma.Decimal | number | null | undefined): string {
  if (val === null || val === undefined) return 'Chưa công bố'
  const num = Prisma.Decimal.isDecimal(val) ? val.toNumber() : Number(val)
  return `${Math.round(num).toLocaleString('vi-VN')} đ`
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function normalizeOrigin(originHint?: string): { origin: string; isPublicHttps: boolean } {
  const fallback = process.env.FRONTEND_URL || 'http://localhost:5173'
  let chosen = fallback
  if (originHint && /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/i.test(originHint.trim())) {
    chosen = originHint.trim().replace(/\/+$/, '')
  }
  const isLocal =
    /localhost|127\.0\.0\.1|0\.0\.0\.0|\.local\b/i.test(chosen) || !chosen.toLowerCase().startsWith('https://')
  return { origin: chosen, isPublicHttps: !isLocal }
}

export interface ShareTemplateItem {
  id: 'TRANSPARENT_COST' | 'COMMUNITY_GROUP' | 'ZALO_QUICK'
  label: string
  description: string
  content: string
}

/**
 * US-131: Social Bridge — builds compliant, transparent share links & ready-to-paste templates
 * for Facebook, Zalo, and direct link copying.
 * - Strictly uses official web share intents (never auto-posts to accounts/groups, never uses unofficial APIs).
 * - Strictly public-safe: never exposes contactPhone, author email, CCCD, bank accounts, or exact private coordinates.
 * - Never fabricates a "Verified" badge if the post has no active Trust Passport verification.
 */
export async function getPostSocialShareKit(
  postId: number,
  originHint?: string,
  viewer?: PostActor
) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      type: true,
      isDemo: true,
      title: true,
      content: true,
      price: true,
      depositAmount: true,
      minLeaseMonths: true,
      noticeDays: true,
      area: true,
      location: true,
      roomType: true,
      amenities: true,
      shareScope: true,
      rating: true,
      referralCode: true,
      status: true,
      moderationStatus: true,
      photos: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
      room: {
        select: {
          id: true,
          roomNumber: true,
          status: true,
          isHidden: true,
          capacity: true,
          house: { select: { status: true } },
        },
      },
    },
  })

  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }

  const isAuthorOrAdmin =
    Boolean(viewer) && (viewer!.id === post.authorId || viewer!.roles.includes('ADMIN'))
  const linkedRoomUnavailable =
    post.room !== null &&
    (post.room.isHidden || post.room.status !== 'AVAILABLE' || post.room.house.status !== 'ACTIVE')

  const isPubliclyVisible =
    post.status === 'PUBLISHED' &&
    post.moderationStatus === 'APPROVED' &&
    !linkedRoomUnavailable &&
    (!post.isDemo || isDemoModeEnabled())

  if (!isPubliclyVisible && !isAuthorOrAdmin) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Chỉ có thể tạo liên kết chia sẻ cho bài đăng công khai hợp lệ')
  }

  const { origin, isPublicHttps } = normalizeOrigin(originHint)
  const refSuffix = post.referralCode ? `?ref=${encodeURIComponent(post.referralCode)}` : ''
  const shareUrl = `${origin}/posts/${post.id}${refSuffix}`
  const cleanTitle = sanitizePlainText(post.title)
  const cleanLocation = sanitizePlainText(post.location)
  const amenities = Array.isArray(post.amenities) ? (post.amenities as string[]).slice(0, 6) : []

  let templates: ShareTemplateItem[] = []
  let summaryLine = `${cleanTitle} — ${cleanLocation}`

  if (post.type === 'FOR_RENT') {
    const [trueRent, passport] = await Promise.all([
      estimatePostTrueRent(postId, {}, viewer),
      getPostTrustPassport(postId, viewer),
    ])

    const rentVal = post.price !== null ? Number(post.price) : null
    const areaText = post.area !== null ? `${Number(post.area)} m²` : 'Chưa công bố diện tích'
    const electricLine = trueRent.recurringLines.find((l) => l.code === 'ELECTRIC')
    const waterLine = trueRent.recurringLines.find((l) => l.code === 'WATER')
    const serviceLines = trueRent.recurringLines.filter((l) => l.code === 'SERVICE')

    const electricText =
      electricLine && electricLine.source !== 'UNDISCLOSED'
        ? `${fmtVnd(electricLine.unitPrice)}/kWh`
        : 'Trao đổi trực tiếp với người đăng'
    const waterText =
      waterLine && waterLine.source !== 'UNDISCLOSED'
        ? `${fmtVnd(waterLine.unitPrice)}/${waterLine.unit}`
        : 'Trao đổi trực tiếp với người đăng'
    const serviceText =
      serviceLines.length > 0
        ? serviceLines.map((s) => `${s.label.replace('Phí dịch vụ: ', '')}: ${fmtVnd(s.amount)}`).join(', ')
        : 'Chưa công bố phí dịch vụ riêng'
    const depositText =
      trueRent.depositLine.source !== 'UNDISCLOSED'
        ? fmtVnd(trueRent.depositLine.amount)
        : 'Trao đổi trực tiếp khi xem phòng'

    const trustLine = passport.hasVerifiedBadge
      ? `Hồ sơ Trust Passport: ${passport.badgeLabel}`
      : `Nguồn xác nhận phòng: ${passport.vacancyConfirmation.sourceLabel}`

    summaryLine = `${cleanTitle} | Giá thuê: ${fmtVnd(rentVal)}/tháng · ${areaText} · ${cleanLocation}`

    const transparentContent = [
      `[TrọMate] ${cleanTitle}${post.isDemo ? ' (Dữ liệu mẫu DEMO)' : ''}`,
      `Khu vực: ${cleanLocation}`,
      `Loại phòng: ${post.roomType || 'Phòng trọ'} · Diện tích: ${areaText}`,
      `--- Bảng chi phí minh bạch (TrueRent) ---`,
      `• Giá thuê cố định: ${fmtVnd(rentVal)}/tháng`,
      `• Điện: ${electricText} | Nước: ${waterText}`,
      `• Phí dịch vụ: ${serviceText}`,
      `• Tiền đặt cọc: ${depositText}`,
      `• Dự toán định kỳ tham khảo (${trueRent.inputs.electricKwh} kWh, ${trueRent.inputs.waterM3} m³): ~${fmtVnd(trueRent.totals.recurringMonthlyTotal)}/tháng`,
      `• Tổng chuẩn bị tháng đầu (ước tính): ~${fmtVnd(trueRent.totals.firstMonthTotal)}`,
      `• ${trustLine}`,
      `Xem chi tiết & bảng tính TrueRent tại: ${shareUrl}`,
    ].join('\n')

    const groupContent = [
      `CHO THUÊ ${(post.roomType || 'PHÒNG TRỌ').toUpperCase()} — ${cleanLocation.toUpperCase()}`,
      `${cleanTitle}`,
      `- Giá thuê niêm yết: ${fmtVnd(rentVal)}/tháng (${areaText})`,
      `- Tiền cọc: ${depositText}${post.minLeaseMonths ? ` · Hợp đồng tối thiểu ${post.minLeaseMonths} tháng` : ''}`,
      `- Điện: ${electricText} · Nước: ${waterText}`,
      amenities.length > 0 ? `- Tiện ích: ${amenities.join(', ')}` : null,
      `- ${trustLine}`,
      `Xem hình ảnh thực tế, bản đồ & đặt lịch xem phòng: ${shareUrl}`,
    ]
      .filter(Boolean)
      .join('\n')

    const zaloQuickContent = [
      `Mình gửi thông tin phòng "${cleanTitle}" tại ${cleanLocation}:`,
      `Giá thuê ${fmtVnd(rentVal)}/tháng (${areaText}), dự toán định kỳ TrueRent khoảng ~${fmtVnd(trueRent.totals.recurringMonthlyTotal)}/tháng.`,
      `Chi tiết phòng & hình ảnh: ${shareUrl}`,
    ].join('\n')

    templates = [
      {
        id: 'TRANSPARENT_COST',
        label: 'Minh bạch chi phí TrueRent',
        description: 'Đầy đủ giá thuê, điện nước, tiền cọc, dự toán định kỳ & tháng đầu.',
        content: transparentContent,
      },
      {
        id: 'COMMUNITY_GROUP',
        label: 'Đăng nhóm Facebook tìm trọ',
        description: 'Bố cục rõ ràng để dán vào bài viết hoặc nhóm cộng đồng Facebook.',
        content: groupContent,
      },
      {
        id: 'ZALO_QUICK',
        label: 'Tin nhắn ngắn gửi Zalo',
        description: 'Ngắn gọn 3 dòng để gửi nhanh cho bạn bè hoặc khách hỏi thuê qua Zalo.',
        content: zaloQuickContent,
      },
    ]
  } else {
    const genericContent = [
      `[TrọMate] ${cleanTitle}`,
      `Khu vực: ${cleanLocation}`,
      post.shareScope ? `Phạm vi ở ghép: ${sanitizePlainText(post.shareScope)}` : null,
      post.rating ? `Đánh giá: ${post.rating}/5 sao` : null,
      `Xem chi tiết tại: ${shareUrl}`,
    ]
      .filter(Boolean)
      .join('\n')

    templates = [
      {
        id: 'TRANSPARENT_COST',
        label: 'Nội dung chia sẻ chuẩn',
        description: 'Tóm tắt bài đăng cộng đồng kèm đường dẫn trực tiếp.',
        content: genericContent,
      },
      {
        id: 'ZALO_QUICK',
        label: 'Tin nhắn ngắn gửi Zalo',
        description: 'Ngắn gọn để gửi qua tin nhắn.',
        content: `${cleanTitle} (${cleanLocation})\nXem tại: ${shareUrl}`,
      },
    ]
  }

  // Official Facebook Web Share Dialog URL (user reviews & confirms in Facebook; zero auto-posting)
  const facebookShareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    shareUrl
  )}&quote=${encodeURIComponent(summaryLine)}`

  // Official Zalo Web Share / Chat entry:
  // Note: Zalo's external link preview crawler only fetches public HTTPS domains; on localhost we provide
  // honest guidance + 1-click copy caption & open Zalo Web / OS Web Share sheet.
  const zaloShareUrl = isPublicHttps
    ? `https://sp.zalo.me/plugins/share?url=${encodeURIComponent(shareUrl)}`
    : 'https://chat.zalo.me/'

  const coverRaw = post.photos[0]?.url || '/images/hero-residence.jpg'
  const ogImageUrl = coverRaw.startsWith('http')
    ? coverRaw
    : coverRaw.startsWith('data:')
      ? `${origin}/images/hero-residence.jpg`
      : `${origin}${coverRaw}`

  return {
    postId: post.id,
    postType: post.type,
    isDemo: Boolean(post.isDemo),
    isPublicStatus: post.status === 'PUBLISHED' && post.moderationStatus === 'APPROVED',
    shareUrl,
    isPublicHttpsDomain: isPublicHttps,
    summaryLine,
    platforms: {
      facebook: {
        supported: true,
        shareDialogUrl: facebookShareUrl,
        requiresPublicHttpsForCardPreview: !isPublicHttps,
        guidance: isPublicHttps
          ? 'Mở hộp thoại chia sẻ chính thức của Facebook trong thẻ mới (bạn tự kiểm tra và bấm Đăng).'
          : 'Mở hộp thoại chia sẻ chính thức của Facebook; vì đang chạy môi trường nội bộ (localhost), hãy sao chép mẫu nội dung bên dưới để dán kèm bài viết.',
      },
      zalo: {
        supported: true,
        shareUrl: zaloShareUrl,
        supportsNativeWebShare: true,
        requiresPublicHttpsForCardPreview: !isPublicHttps,
        guidance: isPublicHttps
          ? 'Hỗ trợ chia sẻ qua menu chia sẻ của thiết bị (Web Share) hoặc cổng chia sẻ Zalo chính thức.'
          : 'Trên thiết bị di động có hỗ trợ Web Share, chọn Zalo từ khay chia sẻ hệ thống; trên máy tính (localhost), hệ thống tự sao chép sẵn nội dung & liên kết để bạn dán trực tiếp vào Zalo.',
      },
    },
    openGraphMeta: {
      title: `${cleanTitle} | TrọMate`,
      description: summaryLine,
      url: shareUrl,
      image: ogImageUrl,
    },
    complianceNote:
      'TrọMate tuân thủ chính sách nền tảng: không tự ý đăng bài vào tài khoản hoặc hội nhóm mạng xã hội khi chưa có thao tác xác nhận của bạn, và không sử dụng API không chính thức.',
    templates,
  }
}

/**
 * Public-safe OpenGraph HTML card for external social crawlers when hosted on a public HTTPS domain.
 */
export async function renderPostOpenGraphHtml(postId: number, originHint?: string): Promise<string> {
  const kit = await getPostSocialShareKit(postId, originHint)
  const title = escapeHtml(kit.openGraphMeta.title)
  const desc = escapeHtml(kit.openGraphMeta.description)
  const url = escapeHtml(kit.openGraphMeta.url)
  const img = escapeHtml(kit.openGraphMeta.image)

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="TrọMate — PropTech All-in-One" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${img}" />
  <meta http-equiv="refresh" content="0;url=${url}" />
</head>
<body>
  <p>Đang chuyển hướng đến tin đăng trên TrọMate: <a href="${url}">${title}</a></p>
</body>
</html>`
}
