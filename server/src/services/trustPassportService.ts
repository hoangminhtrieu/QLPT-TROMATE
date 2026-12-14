import { Prisma, PrismaClient } from '@prisma/client'
import { PostActor, PostServiceError, sanitizePlainText } from './postService.js'

const prisma = new PrismaClient()

export const STALE_CONFIRMATION_DAYS = 14

export const VERIFICATION_TYPES = [
  'OWNER_IDENTITY',
  'PROPERTY_ADDRESS',
  'PRICE_TRANSPARENCY',
  'PHOTO_AUTHENTICITY',
] as const
export type VerificationType = (typeof VERIFICATION_TYPES)[number]

export const VERIFICATION_TYPE_META: Record<
  VerificationType,
  { label: string; shortLabel: string; description: string }
> = {
  OWNER_IDENTITY: {
    label: 'Xác minh chính chủ / ủy quyền đăng tin',
    shortLabel: 'Chính chủ / Ủy quyền',
    description: 'Đối chiếu tư cách chủ sở hữu khu trọ hoặc hợp đồng cộng tác viên được chủ trọ cấp phép.',
  },
  PROPERTY_ADDRESS: {
    label: 'Xác minh địa chỉ & hiện trạng khu trọ',
    shortLabel: 'Địa chỉ thực tế',
    description: 'Đối chiếu vị trí, địa chỉ khu nhà và tình trạng vận hành thực tế của phòng trọ.',
  },
  PRICE_TRANSPARENCY: {
    label: 'Xác minh bảng giá thuê, điện nước & dịch vụ',
    shortLabel: 'Minh bạch chi phí',
    description: 'Đối chiếu giá thuê niêm yết, tiền cọc, biểu giá điện/nước và phí dịch vụ định kỳ.',
  },
  PHOTO_AUTHENTICITY: {
    label: 'Xác minh hình ảnh thực tế của phòng',
    shortLabel: 'Ảnh phòng thật',
    description: 'Đối chiếu hình ảnh đăng tải khớp với hiện trạng phòng trống thực tế.',
  },
}

export const EVIDENCE_TYPES = [
  'OWNERSHIP_DOC',
  'ONSITE_INSPECTION',
  'UTILITY_BILL_CHECK',
  'LIVE_VIDEO_CALL',
  'PARTNERSHIP_AUTHORIZATION',
] as const
export type EvidenceType = (typeof EVIDENCE_TYPES)[number]

export const EVIDENCE_TYPE_LABELS: Record<EvidenceType, string> = {
  OWNERSHIP_DOC: 'Hồ sơ sở hữu / quản lý khu trọ',
  ONSITE_INSPECTION: 'Kiểm tra thực tế tại địa chỉ',
  UTILITY_BILL_CHECK: 'Đối chiếu bảng giá & hóa đơn điện nước mẫu',
  LIVE_VIDEO_CALL: 'Xác minh qua Video Call trực tiếp tại phòng',
  PARTNERSHIP_AUTHORIZATION: 'Đối chiếu ủy quyền Cộng tác viên hiệu lực',
}

export const VACANCY_SOURCES = [
  'CONTRACT_SYSTEM_SYNC',
  'ONE_CLICK_ROOM_SYNC',
  'LANDLORD_CONFIRMATION',
  'COLLABORATOR_CONFIRMATION',
  'ADMIN_VERIFICATION',
  'AUTHOR_SELF_DECLARED',
] as const
export type VacancyConfirmationSource = (typeof VACANCY_SOURCES)[number]

export const VACANCY_SOURCE_LABELS: Record<VacancyConfirmationSource, string> = {
  CONTRACT_SYSTEM_SYNC: 'Đồng bộ tự động từ hệ thống Hợp đồng',
  ONE_CLICK_ROOM_SYNC: 'Đồng bộ 1 chạm từ hồ sơ phòng Chủ trọ',
  LANDLORD_CONFIRMATION: 'Chủ trọ xác nhận trực tiếp tình trạng phòng',
  COLLABORATOR_CONFIRMATION: 'Cộng tác viên được ủy quyền xác nhận',
  ADMIN_VERIFICATION: 'Quản trị viên kiểm tra & xác nhận',
  AUTHOR_SELF_DECLARED: 'Người đăng tự kê khai khi cập nhật tin',
}

export interface CompactTrustSummary {
  hasVerifiedBadge: boolean
  activeVerifiedCount: number
  totalCategories: number
  verifiedTypes: VerificationType[]
  badgeLabel: string
  confirmedAt: string
  confirmedSource: VacancyConfirmationSource
  confirmedSourceLabel: string
  daysSinceConfirmed: number
  staleThresholdDays: number
  isStale: boolean
  staleWarning: string | null
}

function assertAdmin(actor: PostActor) {
  if (!actor.roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Quản trị viên (ADMIN) mới có quyền cấp hoặc thu hồi nhãn xác minh')
  }
}

export function resolveFallbackVacancyConfirmation(post: {
  statusConfirmedAt?: Date | null
  statusConfirmedSource?: string | null
  syncSnapshot?: unknown
  referralCode?: string | null
  roomId?: number | null
  updatedAt: Date
  createdAt: Date
}): { confirmedAt: Date; source: VacancyConfirmationSource } {
  if (
    post.statusConfirmedAt &&
    post.statusConfirmedSource &&
    VACANCY_SOURCES.includes(post.statusConfirmedSource as VacancyConfirmationSource)
  ) {
    return {
      confirmedAt: post.statusConfirmedAt,
      source: post.statusConfirmedSource as VacancyConfirmationSource,
    }
  }

  if (post.syncSnapshot && typeof post.syncSnapshot === 'object') {
    const snap = post.syncSnapshot as { syncedAt?: string }
    const parsed = snap.syncedAt ? new Date(snap.syncedAt) : null
    return {
      confirmedAt: parsed && !Number.isNaN(parsed.getTime()) ? parsed : post.updatedAt,
      source: 'ONE_CLICK_ROOM_SYNC',
    }
  }

  if (post.referralCode && post.roomId) {
    return { confirmedAt: post.updatedAt, source: 'COLLABORATOR_CONFIRMATION' }
  }
  if (post.roomId) {
    return { confirmedAt: post.updatedAt, source: 'LANDLORD_CONFIRMATION' }
  }
  return { confirmedAt: post.updatedAt || post.createdAt, source: 'AUTHOR_SELF_DECLARED' }
}

export function computeStaleStatus(params: {
  confirmedAt: Date
  needsUpdate?: boolean
  needsUpdateReason?: string | null
  now?: Date
}) {
  const now = params.now ?? new Date()
  const elapsedMs = Math.max(0, now.getTime() - params.confirmedAt.getTime())
  const daysSinceConfirmed = Math.floor(elapsedMs / (24 * 60 * 60 * 1000))
  const overdueByAge = daysSinceConfirmed > STALE_CONFIRMATION_DAYS
  const overdueByRoomChange = Boolean(params.needsUpdate)
  const isStale = overdueByAge || overdueByRoomChange

  let staleWarning: string | null = null
  if (overdueByRoomChange && overdueByAge) {
    staleWarning = `Thông tin phòng đã ${daysSinceConfirmed} ngày chưa xác nhận lại và hồ sơ phòng vừa có thay đổi (${params.needsUpdateReason || 'giá/ảnh phòng'}). Vui lòng hỏi người đăng xác nhận trước khi đặt lịch hoặc đặt cọc.`
  } else if (overdueByRoomChange) {
    staleWarning = `Hồ sơ phòng gốc vừa thay đổi (${params.needsUpdateReason || 'giá hoặc hình ảnh'}) nhưng người đăng chưa xác nhận đồng bộ lại bài đăng.`
  } else if (overdueByAge) {
    staleWarning = `Tin đăng đã ${daysSinceConfirmed} ngày chưa xác nhận lại tình trạng phòng (quá ngưỡng ${STALE_CONFIRMATION_DAYS} ngày). Hãy nhắn tin hỏi chủ trọ trước khi di chuyển xem phòng.`
  }

  return {
    daysSinceConfirmed,
    staleThresholdDays: STALE_CONFIRMATION_DAYS,
    isStale,
    staleWarning,
  }
}

/**
 * US-122: Reconcile expirations & condition invalidations for a post's ACTIVE verifications.
 * Guarantees expired or invalidated verifications are NEVER returned as VERIFIED.
 */
export async function reconcilePostVerifications(postId: number): Promise<void> {
  const now = new Date()
  const activeRows = await prisma.postVerification.findMany({
    where: { postId, status: 'ACTIVE' },
    select: { id: true, verificationType: true, expiresAt: true },
  })
  if (activeRows.length === 0) return

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      title: true,
      status: true,
      moderationStatus: true,
      referralCode: true,
      roomId: true,
      author: { select: { roles: true } },
      room: {
        select: {
          id: true,
          status: true,
          isHidden: true,
          houseId: true,
          house: { select: { ownerId: true, status: true } },
          contracts: { where: { status: 'ACTIVE' }, select: { id: true }, take: 1 },
        },
      },
    },
  })
  if (!post) return

  // 1. Expire rows whose expiresAt <= now
  const expiredIds = activeRows.filter((r) => r.expiresAt.getTime() <= now.getTime()).map((r) => r.id)
  if (expiredIds.length > 0) {
    await prisma.$transaction(async (tx) => {
      await tx.postVerification.updateMany({
        where: { id: { in: expiredIds }, status: 'ACTIVE' },
        data: {
          status: 'EXPIRED',
          revokedAt: now,
          revokedReason: 'Nhãn xác minh đã hết thời hạn hiệu lực định kỳ.',
        },
      })
      await tx.auditLog.create({
        data: {
          userId: post.authorId,
          action: 'POST_VERIFICATION_EXPIRED',
          resource: 'post',
          resourceId: post.id,
          changes: JSON.stringify({ expiredIds }),
        },
      })
    })
  }

  // 2. Check structural eligibility conditions for remaining active rows
  const remaining = activeRows.filter((r) => !expiredIds.includes(r.id))
  if (remaining.length === 0) return

  let invalidReason: string | null = null
  if (post.moderationStatus === 'REJECTED') {
    invalidReason = 'Bài đăng đã bị ẩn/từ chối kiểm duyệt do vi phạm quy định.'
  } else if (post.status === 'CLOSED' || post.status === 'RENTED') {
    invalidReason = `Bài đăng đã chuyển sang trạng thái ${post.status}, không còn hiệu lực chào thuê.`
  } else if (post.room) {
    if (post.room.house.status !== 'ACTIVE') {
      invalidReason = 'Khu trọ liên kết đã ngưng hoạt động.'
    } else if (post.room.isHidden) {
      invalidReason = 'Phòng liên kết đã được chủ trọ chuyển sang chế độ ẩn.'
    } else if (post.room.status !== 'AVAILABLE' || post.room.contracts.length > 0) {
      invalidReason = 'Phòng liên kết không còn trống hoặc đã có hợp đồng thuê hiệu lực.'
    } else if (post.authorId !== post.room.house.ownerId) {
      const partnership = await prisma.houseCollaborator.findFirst({
        where: { userId: post.authorId, houseId: post.room.houseId, status: 'ACTIVE' },
        select: { id: true },
      })
      if (!partnership) {
        invalidReason = 'Quyền cộng tác viên của người đăng đối với khu trọ này đã bị thu hồi.'
      }
    }
  }

  if (invalidReason) {
    const revokeIds = remaining.map((r) => r.id)
    await prisma.$transaction(async (tx) => {
      await tx.postVerification.updateMany({
        where: { id: { in: revokeIds }, status: 'ACTIVE' },
        data: {
          status: 'REVOKED',
          revokedAt: now,
          revokedReason: invalidReason,
        },
      })
      await tx.auditLog.create({
        data: {
          userId: post.authorId,
          action: 'POST_VERIFICATION_AUTO_REVOKED',
          resource: 'post',
          resourceId: post.id,
          changes: JSON.stringify({ revokeIds, reason: invalidReason }),
        },
      })
      await tx.notification.create({
        data: {
          userId: post.authorId,
          type: 'VERIFICATION_REVOKED',
          title: 'Nhãn xác minh tin đăng đã được thu hồi tự động',
          body: `Tin "${post.title}" không còn giữ nhãn xác minh. Lý do: ${invalidReason}`.slice(0, 500),
          linkUrl: `/posts/${post.id}`,
          postId: post.id,
        },
      })
    })
  }
}

/**
 * US-122: Auto-revoke specific verification categories when author edits verified attributes
 * or when admin/contract events invalidate the listing.
 */
export async function autoRevokePostVerifications(params: {
  postId: number
  types?: VerificationType[]
  reason: string
  actorId?: number
}) {
  const where: Prisma.PostVerificationWhereInput = {
    postId: params.postId,
    status: 'ACTIVE',
  }
  if (params.types && params.types.length > 0) {
    where.verificationType = { in: params.types }
  }

  const active = await prisma.postVerification.findMany({
    where,
    select: { id: true, verificationType: true },
  })
  if (active.length === 0) return 0

  const post = await prisma.post.findUnique({
    where: { id: params.postId },
    select: { id: true, authorId: true, title: true },
  })
  if (!post) return 0

  const now = new Date()
  await prisma.$transaction(async (tx) => {
    await tx.postVerification.updateMany({
      where: { id: { in: active.map((a) => a.id) }, status: 'ACTIVE' },
      data: {
        status: 'REVOKED',
        revokedBy: params.actorId ?? null,
        revokedAt: now,
        revokedReason: params.reason.slice(0, 300),
      },
    })
    await tx.auditLog.create({
      data: {
        userId: params.actorId ?? post.authorId,
        action: 'POST_VERIFICATION_REVOKED',
        resource: 'post',
        resourceId: post.id,
        changes: JSON.stringify({
          revokedTypes: active.map((a) => a.verificationType),
          reason: params.reason,
        }),
      },
    })
    await tx.notification.create({
      data: {
        userId: post.authorId,
        type: 'VERIFICATION_REVOKED',
        title: 'Nhãn xác minh tin đăng đã bị thu hồi',
        body: `Nhãn xác minh trên tin "${post.title}" đã bị thu hồi. Lý do: ${params.reason}`.slice(0, 500),
        linkUrl: `/posts/${post.id}`,
        postId: post.id,
      },
    })
  })

  return active.length
}

/**
 * US-128: Notify seekers/tenants who saved a post (and the author) when room confirmation becomes stale,
 * deduplicated within a 7-day window per user + postId so notifications never spam.
 */
export async function notifyStaleConfirmationSubscribers(postId: number, staleWarning: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      title: true,
      authorId: true,
      status: true,
      isDemo: true,
      saves: { select: { userId: true } },
    },
  })
  if (!post || post.isDemo || post.status !== 'PUBLISHED') return 0

  const recipientIds = Array.from(new Set([post.authorId, ...post.saves.map((s) => s.userId)]))
  if (recipientIds.length === 0) return 0

  const dedupeSince = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  const existing = await prisma.notification.findMany({
    where: {
      postId: post.id,
      type: 'POST_CONFIRMATION_STALE',
      userId: { in: recipientIds },
      createdAt: { gte: dedupeSince },
    },
    select: { userId: true },
  })
  const alreadyNotified = new Set(existing.map((e) => e.userId))
  const toNotify = recipientIds.filter((uid) => !alreadyNotified.has(uid))
  if (toNotify.length === 0) return 0

  await prisma.notification.createMany({
    data: toNotify.map((uid) => ({
      userId: uid,
      type: 'POST_CONFIRMATION_STALE',
      title:
        uid === post.authorId
          ? 'Tin đăng của bạn đã quá hạn xác nhận tình trạng phòng'
          : 'Cảnh báo: Phòng bạn đã lưu quá hạn xác nhận thông tin',
      body:
        uid === post.authorId
          ? `Tin "${post.title}": ${staleWarning} Vui lòng mở tin để xác nhận lại tình trạng phòng trống.`.slice(0, 500)
          : `Tin "${post.title}": ${staleWarning}`.slice(0, 500),
      linkUrl: `/posts/${post.id}`,
      postId: post.id,
    })),
  })

  return toNotify.length
}

/**
 * Batch helper for listPublicPosts (0 N+1 queries): builds CompactTrustSummary for every card in Marketplace.
 */
export async function buildBatchTrustSummaries(
  posts: Array<{
    id: number
    statusConfirmedAt?: Date | null
    statusConfirmedSource?: string | null
    syncSnapshot?: unknown
    referralCode?: string | null
    roomId?: number | null
    needsUpdate?: boolean
    needsUpdateReason?: string | null
    updatedAt: Date
    createdAt: Date
  }>
): Promise<Map<number, CompactTrustSummary>> {
  const result = new Map<number, CompactTrustSummary>()
  if (posts.length === 0) return result

  const now = new Date()
  const postIds = posts.map((p) => p.id)

  // Auto-expire any overdue rows in batch first so Marketplace cards never show expired badges
  await prisma.postVerification.updateMany({
    where: {
      postId: { in: postIds },
      status: 'ACTIVE',
      expiresAt: { lte: now },
    },
    data: {
      status: 'EXPIRED',
      revokedAt: now,
      revokedReason: 'Nhãn xác minh đã hết thời hạn hiệu lực định kỳ.',
    },
  })

  const activeRows = await prisma.postVerification.findMany({
    where: {
      postId: { in: postIds },
      status: 'ACTIVE',
      expiresAt: { gt: now },
    },
    select: { postId: true, verificationType: true },
  })

  const byPost = new Map<number, Set<VerificationType>>()
  for (const r of activeRows) {
    if (!VERIFICATION_TYPES.includes(r.verificationType as VerificationType)) continue
    if (!byPost.has(r.postId)) byPost.set(r.postId, new Set())
    byPost.get(r.postId)!.add(r.verificationType as VerificationType)
  }

  for (const post of posts) {
    const verifiedSet = byPost.get(post.id) ?? new Set<VerificationType>()
    const verifiedTypes = VERIFICATION_TYPES.filter((t) => verifiedSet.has(t))
    const activeVerifiedCount = verifiedTypes.length
    const hasVerifiedBadge = activeVerifiedCount > 0

    const { confirmedAt, source } = resolveFallbackVacancyConfirmation(post)
    const stale = computeStaleStatus({
      confirmedAt,
      needsUpdate: post.needsUpdate,
      needsUpdateReason: post.needsUpdateReason,
      now,
    })

    result.set(post.id, {
      hasVerifiedBadge,
      activeVerifiedCount,
      totalCategories: VERIFICATION_TYPES.length,
      verifiedTypes,
      badgeLabel: !hasVerifiedBadge
        ? 'Chưa có nhãn xác minh'
        : activeVerifiedCount === VERIFICATION_TYPES.length
          ? `Đã xác minh ${activeVerifiedCount}/${VERIFICATION_TYPES.length}`
          : `Đã xác minh ${activeVerifiedCount}/${VERIFICATION_TYPES.length}`,
      confirmedAt: confirmedAt.toISOString(),
      confirmedSource: source,
      confirmedSourceLabel: VACANCY_SOURCE_LABELS[source],
      daysSinceConfirmed: stale.daysSinceConfirmed,
      staleThresholdDays: stale.staleThresholdDays,
      isStale: stale.isStale,
      staleWarning: stale.staleWarning,
    })
  }

  return result
}

/**
 * US-134, US-122, US-126, US-128: Full Trust Passport & Vacancy Evidence payload for PostDetailPage.
 */
export async function getPostTrustPassport(postId: number, viewer?: PostActor) {
  await reconcilePostVerifications(postId)

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      roomId: true,
      type: true,
      title: true,
      status: true,
      moderationStatus: true,
      isDemo: true,
      needsUpdate: true,
      needsUpdateReason: true,
      statusConfirmedAt: true,
      statusConfirmedSource: true,
      syncSnapshot: true,
      referralCode: true,
      createdAt: true,
      updatedAt: true,
      room: {
        select: {
          id: true,
          roomNumber: true,
          status: true,
          isHidden: true,
          house: { select: { id: true, name: true, status: true } },
        },
      },
      verifications: {
        orderBy: [{ verifiedAt: 'desc' }, { id: 'desc' }],
        include: {
          verifier: { select: { id: true, fullName: true } },
        },
      },
      statusConfirmations: {
        orderBy: [{ confirmedAt: 'desc' }, { id: 'desc' }],
        take: 5,
      },
    },
  })

  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }

  const isAdmin = Boolean(viewer?.roles.includes('ADMIN'))
  const isAuthor = Boolean(viewer && viewer.id === post.authorId)
  const isPubliclyVisible =
    post.status === 'PUBLISHED' &&
    post.moderationStatus === 'APPROVED' &&
    (!post.room || (!post.room.isHidden && post.room.house.status === 'ACTIVE'))

  if (!isPubliclyVisible && !isAdmin && !isAuthor) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Bài đăng không hiển thị công khai')
  }

  const categories = VERIFICATION_TYPES.map((vType) => {
    const meta = VERIFICATION_TYPE_META[vType]
    const rowsForType = post.verifications.filter((v) => v.verificationType === vType)
    const activeRow = rowsForType.find((v) => v.status === 'ACTIVE')
    const latestRow = activeRow ?? rowsForType[0] ?? null

    if (!latestRow) {
      return {
        type: vType,
        label: meta.label,
        shortLabel: meta.shortLabel,
        description: meta.description,
        status: 'UNVERIFIED' as const,
        verificationId: null,
        evidenceType: null,
        evidenceTypeLabel: null,
        publicSummary: null,
        evidenceRef: null,
        verifiedBy: null,
        verifierName: null,
        verifiedAt: null,
        expiresAt: null,
        revokedAt: null,
        revokedReason: null,
      }
    }

    const mappedStatus =
      latestRow.status === 'ACTIVE'
        ? ('VERIFIED' as const)
        : latestRow.status === 'EXPIRED'
          ? ('EXPIRED' as const)
          : ('REVOKED' as const)

    return {
      type: vType,
      label: meta.label,
      shortLabel: meta.shortLabel,
      description: meta.description,
      status: mappedStatus,
      verificationId: latestRow.id,
      evidenceType: latestRow.evidenceType,
      evidenceTypeLabel:
        EVIDENCE_TYPE_LABELS[latestRow.evidenceType as EvidenceType] || latestRow.evidenceType,
      publicSummary: latestRow.publicSummary,
      // Internal evidence reference ID/document note is strictly visible to ADMIN only
      evidenceRef: isAdmin ? latestRow.evidenceRef : null,
      verifiedBy: latestRow.verifiedBy,
      verifierName: latestRow.verifier.fullName,
      verifiedAt: latestRow.verifiedAt.toISOString(),
      expiresAt: latestRow.expiresAt.toISOString(),
      revokedAt: latestRow.revokedAt ? latestRow.revokedAt.toISOString() : null,
      revokedReason: latestRow.revokedReason ?? null,
    }
  })

  const activeVerifiedCount = categories.filter((c) => c.status === 'VERIFIED').length
  const hasExpiredOrRevoked = categories.some((c) => c.status === 'EXPIRED' || c.status === 'REVOKED')
  const hasVerifiedBadge = activeVerifiedCount > 0

  const { confirmedAt, source } = resolveFallbackVacancyConfirmation(post)
  const stale = computeStaleStatus({
    confirmedAt,
    needsUpdate: post.needsUpdate,
    needsUpdateReason: post.needsUpdateReason,
  })

  if (stale.isStale && stale.staleWarning) {
    await notifyStaleConfirmationSubscribers(post.id, stale.staleWarning)
  }

  return {
    postId: post.id,
    isDemo: Boolean(post.isDemo),
    hasVerifiedBadge,
    overallState: hasVerifiedBadge
      ? activeVerifiedCount === VERIFICATION_TYPES.length
        ? 'FULLY_VERIFIED'
        : 'PARTIALLY_VERIFIED'
      : hasExpiredOrRevoked
        ? 'REVOKED_OR_EXPIRED'
        : 'UNVERIFIED',
    activeVerifiedCount,
    totalCategories: VERIFICATION_TYPES.length,
    badgeLabel: !hasVerifiedBadge
      ? 'Chưa có nhãn xác minh'
      : activeVerifiedCount === VERIFICATION_TYPES.length
        ? 'Đã xác minh toàn diện (4/4)'
        : `Đã xác minh ${activeVerifiedCount}/${VERIFICATION_TYPES.length} hạng mục`,
    policyNote:
      'TrọMate chỉ hiển thị nhãn Đã xác minh khi Quản trị viên đã kiểm tra bằng chứng hợp lệ và còn trong thời hạn hiệu lực. Mọi thay đổi về giá, địa chỉ, hình ảnh hoặc trạng thái phòng sẽ tự động thu hồi nhãn tương ứng.',
    categories,
    vacancyConfirmation: {
      confirmedAt: confirmedAt.toISOString(),
      source,
      sourceLabel: VACANCY_SOURCE_LABELS[source],
      roomLinked: Boolean(post.room),
      roomNumber: post.room?.roomNumber ?? null,
      roomStatus: post.room?.status ?? null,
      houseName: post.room?.house.name ?? null,
      needsUpdate: post.needsUpdate,
      needsUpdateReason: post.needsUpdateReason,
      daysSinceConfirmed: stale.daysSinceConfirmed,
      staleThresholdDays: stale.staleThresholdDays,
      isStale: stale.isStale,
      staleWarning: stale.staleWarning,
      recentHistory: post.statusConfirmations.map((h) => ({
        id: h.id,
        source: h.source,
        sourceLabel:
          VACANCY_SOURCE_LABELS[h.source as VacancyConfirmationSource] || h.source,
        roomStatusSnapshot: h.roomStatusSnapshot,
        note: h.note,
        confirmedAt: h.confirmedAt.toISOString(),
      })),
    },
  }
}

/**
 * US-121: Admin records verification evidence, verifier, verification date, and expiration window.
 * Strictly forbids verifying DEMO posts or posts without real evidence.
 */
export async function grantPostVerification(
  actor: PostActor,
  postId: number,
  input: {
    verificationType?: string
    evidenceType?: string
    publicSummary?: string
    evidenceRef?: string
    validDays?: number | string
    expiresAt?: string
  }
) {
  assertAdmin(actor)

  const vType = String(input.verificationType || '').trim().toUpperCase() as VerificationType
  if (!VERIFICATION_TYPES.includes(vType)) {
    throw new PostServiceError(
      400,
      'INVALID_VERIFICATION_TYPE',
      `Loại xác minh phải thuộc một trong: ${VERIFICATION_TYPES.join(', ')}`
    )
  }

  const eType = String(input.evidenceType || '').trim().toUpperCase() as EvidenceType
  if (!EVIDENCE_TYPES.includes(eType)) {
    throw new PostServiceError(
      400,
      'INVALID_EVIDENCE_TYPE',
      `Loại bằng chứng phải thuộc một trong: ${EVIDENCE_TYPES.join(', ')}`
    )
  }

  const publicSummary = sanitizePlainText(String(input.publicSummary || ''))
  if (publicSummary.length < 10 || publicSummary.length > 300) {
    throw new PostServiceError(
      400,
      'INVALID_PUBLIC_SUMMARY',
      'Tóm tắt bằng chứng công khai bắt buộc từ 10 đến 300 ký tự'
    )
  }

  const evidenceRef = sanitizePlainText(String(input.evidenceRef || ''))
  if (evidenceRef.length < 5 || evidenceRef.length > 500) {
    throw new PostServiceError(
      400,
      'EVIDENCE_REF_REQUIRED',
      'Mã hồ sơ / ghi chú bằng chứng kiểm tra nội bộ bắt buộc từ 5 đến 500 ký tự'
    )
  }

  const now = new Date()
  let expiresAt: Date
  if (input.expiresAt) {
    const parsed = new Date(input.expiresAt)
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= now.getTime()) {
      throw new PostServiceError(400, 'INVALID_EXPIRES_AT', 'Thời điểm hết hạn xác minh phải nằm trong tương lai')
    }
    expiresAt = parsed
  } else {
    const days = input.validDays !== undefined && input.validDays !== '' ? Number(input.validDays) : 90
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      throw new PostServiceError(400, 'INVALID_VALID_DAYS', 'Số ngày hiệu lực xác minh phải từ 1 đến 365 ngày')
    }
    expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)
  }

  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      room: {
        select: {
          id: true,
          status: true,
          isHidden: true,
          house: { select: { id: true, status: true } },
          contracts: { where: { status: 'ACTIVE' }, select: { id: true }, take: 1 },
        },
      },
    },
  })

  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  if (post.isDemo) {
    throw new PostServiceError(
      400,
      'DEMO_POST_CANNOT_VERIFY',
      'Không được phép cấp nhãn xác minh cho tin đăng mẫu [DEMO] để đảm bảo tính trung thực của dữ liệu'
    )
  }
  if (post.moderationStatus === 'REJECTED' || post.status === 'CLOSED' || post.status === 'RENTED') {
    throw new PostServiceError(
      400,
      'POST_INELIGIBLE_FOR_VERIFICATION',
      'Không thể cấp xác minh cho bài đăng đã đóng, đã cho thuê hoặc đang bị từ chối kiểm duyệt'
    )
  }
  if (post.room) {
    if (
      post.room.house.status !== 'ACTIVE' ||
      post.room.isHidden ||
      post.room.status !== 'AVAILABLE' ||
      post.room.contracts.length > 0
    ) {
      throw new PostServiceError(
        400,
        'ROOM_INELIGIBLE_FOR_VERIFICATION',
        'Phòng liên kết hiện không còn trống hoặc đang bị ẩn/ngưng hoạt động, không đủ điều kiện cấp nhãn xác minh'
      )
    }
  }

  await prisma.$transaction(async (tx) => {
    // Supersede any prior ACTIVE record for the same verificationType
    await tx.postVerification.updateMany({
      where: { postId, verificationType: vType, status: 'ACTIVE' },
      data: {
        status: 'REVOKED',
        revokedBy: actor.id,
        revokedAt: now,
        revokedReason: 'Được thay thế bởi biên bản xác minh mới hơn.',
      },
    })

    const created = await tx.postVerification.create({
      data: {
        postId,
        verificationType: vType,
        status: 'ACTIVE',
        evidenceType: eType,
        publicSummary,
        evidenceRef,
        verifiedBy: actor.id,
        verifiedAt: now,
        expiresAt,
      },
    })

    await tx.post.update({
      where: { id: postId },
      data: {
        statusConfirmedAt: now,
        statusConfirmedSource: 'ADMIN_VERIFICATION',
      },
    })

    await tx.postStatusConfirmation.create({
      data: {
        postId,
        confirmedBy: actor.id,
        source: 'ADMIN_VERIFICATION',
        roomStatusSnapshot: post.room?.status ?? 'STANDALONE',
        note: `Admin xác minh hạng mục ${VERIFICATION_TYPE_META[vType].shortLabel}`,
        confirmedAt: now,
      },
    })

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'POST_VERIFICATION_GRANTED',
        resource: 'post_verification',
        resourceId: created.id,
        changes: JSON.stringify({
          postId,
          verificationType: vType,
          evidenceType: eType,
          expiresAt: expiresAt.toISOString(),
        }),
      },
    })

    await tx.notification.create({
      data: {
        userId: post.authorId,
        type: 'VERIFICATION_GRANTED',
        title: 'Tin đăng của bạn đã được cấp nhãn xác minh',
        body: `Hạng mục "${VERIFICATION_TYPE_META[vType].label}" trên tin "${post.title}" đã được xác minh (hiệu lực đến ${expiresAt.toLocaleDateString('vi-VN')}).`.slice(
          0,
          500
        ),
        linkUrl: `/posts/${post.id}`,
        postId: post.id,
      },
    })
  })

  return getPostTrustPassport(postId, actor)
}

/**
 * US-122: Admin manually revokes a verification record with mandatory reason.
 */
export async function revokePostVerification(
  actor: PostActor,
  postId: number,
  verificationId: number,
  reasonInput?: string
) {
  assertAdmin(actor)
  const reason = sanitizePlainText(String(reasonInput || ''))
  if (reason.length < 5 || reason.length > 300) {
    throw new PostServiceError(400, 'REASON_REQUIRED', 'Lý do thu hồi nhãn xác minh bắt buộc từ 5 đến 300 ký tự')
  }

  const existing = await prisma.postVerification.findFirst({
    where: { id: verificationId, postId },
    include: { post: { select: { id: true, authorId: true, title: true } } },
  })
  if (!existing) {
    throw new PostServiceError(404, 'VERIFICATION_NOT_FOUND', 'Không tìm thấy bản ghi xác minh')
  }
  if (existing.status !== 'ACTIVE') {
    throw new PostServiceError(409, 'VERIFICATION_NOT_ACTIVE', `Bản ghi xác minh đã ở trạng thái ${existing.status}`)
  }

  const now = new Date()
  await prisma.$transaction(async (tx) => {
    await tx.postVerification.update({
      where: { id: verificationId },
      data: {
        status: 'REVOKED',
        revokedBy: actor.id,
        revokedAt: now,
        revokedReason: reason,
      },
    })

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'POST_VERIFICATION_REVOKED',
        resource: 'post_verification',
        resourceId: verificationId,
        changes: JSON.stringify({
          postId,
          verificationType: existing.verificationType,
          reason,
        }),
      },
    })

    await tx.notification.create({
      data: {
        userId: existing.post.authorId,
        type: 'VERIFICATION_REVOKED',
        title: 'Nhãn xác minh tin đăng đã bị thu hồi',
        body: `Nhãn "${VERIFICATION_TYPE_META[existing.verificationType as VerificationType]?.shortLabel || existing.verificationType}" trên tin "${existing.post.title}" đã bị thu hồi. Lý do: ${reason}`.slice(
          0,
          500
        ),
        linkUrl: `/posts/${postId}`,
        postId,
      },
    })
  })

  return getPostTrustPassport(postId, actor)
}

/**
 * US-126 & US-128: Landlord or authorized Collaborator explicitly re-confirms room availability,
 * refreshing statusConfirmedAt/source and clearing stale warnings after verifying live room/contract status.
 */
export async function confirmPostAvailability(actor: PostActor, postId: number, noteInput?: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      room: {
        select: {
          id: true,
          roomNumber: true,
          status: true,
          isHidden: true,
          houseId: true,
          house: { select: { id: true, ownerId: true, status: true } },
          contracts: { where: { status: 'ACTIVE' }, select: { id: true }, take: 1 },
        },
      },
    },
  })

  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }

  const isHouseOwner = Boolean(post.room && post.room.house.ownerId === actor.id)
  const isAuthor = post.authorId === actor.id
  if (!isAuthor && !isHouseOwner) {
    throw new PostServiceError(
      403,
      'FORBIDDEN',
      'Chỉ người đăng tin hoặc chủ sở hữu khu trọ mới được xác nhận tình trạng phòng của tin này'
    )
  }

  if (post.status === 'CLOSED' || post.status === 'RENTED') {
    throw new PostServiceError(400, 'POST_NOT_ACTIVE', 'Không thể xác nhận còn phòng cho tin đã đóng hoặc đã cho thuê')
  }

  let source: VacancyConfirmationSource = 'AUTHOR_SELF_DECLARED'

  if (post.room) {
    if (post.room.house.status !== 'ACTIVE') {
      throw new PostServiceError(400, 'HOUSE_INACTIVE', 'Khu trọ đang ngưng hoạt động')
    }
    if (post.room.isHidden) {
      throw new PostServiceError(400, 'ROOM_HIDDEN', 'Phòng đang ở chế độ ẩn, không thể xác nhận chào thuê công khai')
    }
    if (post.room.status !== 'AVAILABLE' || post.room.contracts.length > 0) {
      throw new PostServiceError(
        409,
        'ROOM_NOT_AVAILABLE',
        'Phòng hiện không còn trống hoặc đang có hợp đồng hiệu lực — không thể xác nhận còn phòng'
      )
    }

    if (isHouseOwner) {
      source = 'LANDLORD_CONFIRMATION'
    } else {
      const collab = await prisma.houseCollaborator.findFirst({
        where: { userId: actor.id, houseId: post.room.houseId, status: 'ACTIVE' },
        select: { id: true },
      })
      if (!collab) {
        throw new PostServiceError(
          403,
          'CTV_PARTNERSHIP_INACTIVE',
          'Quyền cộng tác viên của bạn với khu trọ này không còn hiệu lực'
        )
      }
      source = 'COLLABORATOR_CONFIRMATION'
    }
  } else if (actor.roles.includes('LANDLORD')) {
    source = 'LANDLORD_CONFIRMATION'
  }

  const note = noteInput ? sanitizePlainText(String(noteInput)).slice(0, 300) : null
  const now = new Date()

  await prisma.$transaction(async (tx) => {
    await tx.post.update({
      where: { id: postId },
      data: {
        statusConfirmedAt: now,
        statusConfirmedSource: source,
        needsUpdate: false,
        needsUpdateReason: null,
      },
    })

    await tx.postStatusConfirmation.create({
      data: {
        postId,
        confirmedBy: actor.id,
        source,
        roomStatusSnapshot: post.room?.status ?? 'STANDALONE',
        note: note || 'Xác nhận phòng hiện vẫn còn trống và thông tin chi phí chính xác.',
        confirmedAt: now,
      },
    })

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'POST_AVAILABILITY_CONFIRMED',
        resource: 'post',
        resourceId: postId,
        changes: JSON.stringify({ source, roomId: post.roomId }),
      },
    })
  })

  return getPostTrustPassport(postId, actor)
}

/**
 * US-121 & US-122: Admin workspace list of real (non-DEMO) listings with verification counts & status
 * so ADMIN can inspect evidence, issue Trust Passport badges, and revoke expired/invalid badges.
 */
export async function listAdminVerificationCandidates(
  actor: PostActor,
  query: { q?: string; filter?: string; page?: number; limit?: number } = {}
) {
  assertAdmin(actor)

  const now = new Date()
  await prisma.postVerification.updateMany({
    where: { status: 'ACTIVE', expiresAt: { lte: now } },
    data: {
      status: 'EXPIRED',
      revokedAt: now,
      revokedReason: 'Nhãn xác minh đã hết thời hạn hiệu lực định kỳ.',
    },
  })

  const page = Number.isInteger(query.page) && (query.page as number) >= 1 ? (query.page as number) : 1
  const limit =
    Number.isInteger(query.limit) && (query.limit as number) >= 1 && (query.limit as number) <= 50
      ? (query.limit as number)
      : 15

  const andConds: Prisma.PostWhereInput[] = [{ isDemo: false }, { type: 'FOR_RENT' }]
  if (query.q && query.q.trim()) {
    const kw = query.q.trim()
    andConds.push({
      OR: [
        { title: { contains: kw } },
        { location: { contains: kw } },
        { author: { fullName: { contains: kw } } },
      ],
    })
  }
  if (query.filter === 'VERIFIED') {
    andConds.push({ verifications: { some: { status: 'ACTIVE', expiresAt: { gt: now } } } })
  } else if (query.filter === 'UNVERIFIED') {
    andConds.push({ verifications: { none: { status: 'ACTIVE', expiresAt: { gt: now } } } })
  } else if (query.filter === 'REVOKED_OR_EXPIRED') {
    andConds.push({ verifications: { some: { status: { in: ['REVOKED', 'EXPIRED'] } } } })
  }

  const where: Prisma.PostWhereInput = { AND: andConds }
  const [total, rows] = await Promise.all([
    prisma.post.count({ where }),
    prisma.post.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        title: true,
        location: true,
        price: true,
        area: true,
        status: true,
        moderationStatus: true,
        needsUpdate: true,
        needsUpdateReason: true,
        statusConfirmedAt: true,
        statusConfirmedSource: true,
        syncSnapshot: true,
        referralCode: true,
        roomId: true,
        createdAt: true,
        updatedAt: true,
        author: { select: { id: true, fullName: true, email: true, roles: true } },
        room: {
          select: {
            id: true,
            roomNumber: true,
            status: true,
            isHidden: true,
            house: { select: { id: true, name: true, status: true } },
          },
        },
      },
    }),
  ])

  const trustMap = await buildBatchTrustSummaries(rows)
  const items = rows.map((p) => ({
    id: p.id,
    title: p.title,
    location: p.location,
    price: p.price !== null ? Number(p.price) : null,
    area: p.area !== null ? Number(p.area) : null,
    status: p.status,
    moderationStatus: p.moderationStatus,
    author: {
      id: p.author.id,
      fullName: p.author.fullName,
      email: p.author.email,
      roles: p.author.roles.split(',').filter(Boolean),
    },
    room: p.room
      ? {
          id: p.room.id,
          roomNumber: p.room.roomNumber,
          status: p.room.status,
          isHidden: p.room.isHidden,
          houseName: p.room.house.name,
          houseStatus: p.room.house.status,
        }
      : null,
    trustSummary: trustMap.get(p.id) ?? null,
    updatedAt: p.updatedAt,
  }))

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  }
}

