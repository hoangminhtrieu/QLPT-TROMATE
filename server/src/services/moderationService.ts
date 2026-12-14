import { Prisma, PrismaClient } from '@prisma/client'
import { PostActor, PostServiceError, sanitizePlainText, validatePhotoUrls } from './postService.js'
import { autoRevokePostVerifications } from './trustPassportService.js'

const prisma = new PrismaClient()

export const REPORT_STATUSES = ['OPEN', 'IN_REVIEW', 'RESOLVED'] as const
export const MAINTENANCE_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const

function assertAdmin(actor: PostActor) {
  if (!actor.roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Quản trị viên mới có quyền thực hiện thao tác kiểm duyệt')
  }
}

export async function createNotification(
  userId: number,
  data: { type: string; title: string; body: string; linkUrl?: string | null; postId?: number | null },
  tx: Prisma.TransactionClient | PrismaClient = prisma
) {
  return tx.notification.create({
    data: {
      userId,
      type: data.type,
      title: data.title.slice(0, 150),
      body: data.body.slice(0, 500),
      linkUrl: data.linkUrl ?? null,
      postId: data.postId ?? null,
    },
  })
}

/**
 * US-112: Admin moderation queue (filter by status/severity, ordered by severity then age).
 */
export async function listReportQueue(
  actor: PostActor,
  query: { status?: string; severity?: string; page?: number; limit?: number }
) {
  assertAdmin(actor)
  const where: Prisma.PostReportWhereInput = {}
  if (query.status && REPORT_STATUSES.includes(query.status.toUpperCase() as (typeof REPORT_STATUSES)[number])) {
    where.status = query.status.toUpperCase()
  }
  if (query.severity && ['LOW', 'MEDIUM', 'HIGH'].includes(query.severity.toUpperCase())) {
    where.severity = query.severity.toUpperCase()
  }
  const page = Number.isInteger(query.page) && (query.page as number) >= 1 ? (query.page as number) : 1
  const limit = Number.isInteger(query.limit) && (query.limit as number) >= 1 && (query.limit as number) <= 50 ? (query.limit as number) : 20

  const [total, rows] = await Promise.all([
    prisma.postReport.count({ where }),
    prisma.postReport.findMany({
      where,
      orderBy: [{ severity: 'asc' }, { createdAt: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        post: { select: { id: true, title: true, status: true, moderationStatus: true, authorId: true } },
        reporter: { select: { id: true, fullName: true } },
      },
    }),
  ])

  const weight: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }
  const items = rows
    .map((r) => ({
      id: r.id,
      postId: r.postId,
      postTitle: r.post.title,
      postStatus: r.post.status,
      postModerationStatus: r.post.moderationStatus,
      reason: r.reason,
      detail: r.detail,
      severity: r.severity,
      status: r.status,
      reporter: r.reporter,
      moderatorId: r.moderatorId,
      moderatedAt: r.moderatedAt,
      resolution: r.resolution,
      createdAt: r.createdAt,
    }))
    .sort((a, b) => (weight[a.severity] ?? 1) - (weight[b.severity] ?? 1) || a.createdAt.getTime() - b.createdAt.getTime())

  return { items, total, page, limit, hasMore: page * limit < total }
}

/**
 * US-112: Update a report status; records moderator + timestamp.
 */
export async function updateReportStatus(
  actor: PostActor,
  reportId: number,
  input: { status: string; resolution?: string }
) {
  assertAdmin(actor)
  const status = String(input.status || '').toUpperCase()
  if (!REPORT_STATUSES.includes(status as (typeof REPORT_STATUSES)[number]) || status === 'OPEN') {
    throw new PostServiceError(400, 'INVALID_REPORT_STATUS', 'Trạng thái báo cáo phải là IN_REVIEW hoặc RESOLVED')
  }
  const resolution = input.resolution ? sanitizePlainText(String(input.resolution)).slice(0, 500) : null
  if (status === 'RESOLVED' && (!resolution || resolution.length < 3)) {
    throw new PostServiceError(400, 'RESOLUTION_REQUIRED', 'Cần ghi kết luận xử lý khi đóng báo cáo')
  }

  const existing = await prisma.postReport.findUnique({ where: { id: reportId } })
  if (!existing) {
    throw new PostServiceError(404, 'REPORT_NOT_FOUND', 'Không tìm thấy báo cáo')
  }

  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.postReport.update({
      where: { id: reportId },
      data: { status, resolution, moderatorId: actor.id, moderatedAt: new Date() },
    })
    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'REPORT_STATUS_CHANGED',
        resource: 'post_report',
        resourceId: reportId,
        changes: JSON.stringify({ from: existing.status, to: status, resolution }),
      },
    })
    return r
  })
  return updated
}

/**
 * US-113 & US-114: Admin hides or restores a violating post. Reason is mandatory, every action is logged
 * and the author is notified with a basic reason + edit guidance link (never the reporter identity).
 */
export async function moderatePostVisibility(
  actor: PostActor,
  postId: number,
  action: 'HIDE' | 'RESTORE',
  reasonInput: string
) {
  assertAdmin(actor)
  const reason = sanitizePlainText(String(reasonInput || ''))
  if (reason.length < 5 || reason.length > 500) {
    throw new PostServiceError(400, 'REASON_REQUIRED', 'Lý do xử lý bắt buộc (5–500 ký tự)')
  }

  const post = await prisma.post.findUnique({ where: { id: postId } })
  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  if (action === 'HIDE' && post.moderationStatus === 'REJECTED') {
    throw new PostServiceError(409, 'ALREADY_HIDDEN', 'Bài đăng đã bị ẩn bởi quản trị viên')
  }
  if (action === 'RESTORE' && post.moderationStatus !== 'REJECTED') {
    throw new PostServiceError(409, 'NOT_HIDDEN', 'Bài đăng hiện không ở trạng thái bị ẩn bởi quản trị viên')
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.post.update({
      where: { id: postId },
      data: {
        moderationStatus: action === 'HIDE' ? 'REJECTED' : 'APPROVED',
        moderationReason: reason,
        moderatedBy: actor.id,
        moderatedAt: new Date(),
      },
      select: { id: true, title: true, authorId: true, moderationStatus: true, moderationReason: true },
    })

    if (action === 'HIDE') {
      // Close out open reports on this post as resolved by the hide action
      await tx.postReport.updateMany({
        where: { postId, status: { in: ['OPEN', 'IN_REVIEW'] } },
        data: { status: 'RESOLVED', resolution: `Bài đăng đã bị ẩn: ${reason}`.slice(0, 500), moderatorId: actor.id, moderatedAt: new Date() },
      })
      // US-122: Auto-revoke any active verification badges when post is hidden for violation
      await tx.postVerification.updateMany({
        where: { postId, status: 'ACTIVE' },
        data: {
          status: 'REVOKED',
          revokedBy: actor.id,
          revokedAt: new Date(),
          revokedReason: `Bài đăng bị ẩn do vi phạm: ${reason}`.slice(0, 300),
        },
      })
    }

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: action === 'HIDE' ? 'POST_HIDDEN_BY_ADMIN' : 'POST_RESTORED_BY_ADMIN',
        resource: 'post',
        resourceId: postId,
        changes: JSON.stringify({ reason, authorId: updated.authorId }),
      },
    })

    await createNotification(
      updated.authorId,
      action === 'HIDE'
        ? {
            type: 'POST_HIDDEN',
            title: 'Bài đăng của bạn đã bị ẩn',
            body: `Bài "${updated.title}" bị ẩn do vi phạm quy định cộng đồng. Lý do: ${reason}. Hãy chỉnh sửa nội dung theo hướng dẫn rồi liên hệ quản trị viên để xem xét lại.`,
            linkUrl: `/marketplace?edit=${postId}`,
            postId,
          }
        : {
            type: 'POST_RESTORED',
            title: 'Bài đăng của bạn đã được khôi phục',
            body: `Bài "${updated.title}" đã được khôi phục hiển thị. Ghi chú: ${reason}.`,
            linkUrl: `/posts/${postId}`,
            postId,
          },
      tx
    )
    return updated
  })
}

export async function listMyNotifications(actor: PostActor, limit = 30) {
  const safe = Number.isInteger(limit) && limit >= 1 && limit <= 100 ? limit : 30
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: 'desc' }, take: safe }),
    prisma.notification.count({ where: { userId: actor.id, readAt: null } }),
  ])
  return { items, unread }
}

export async function markNotificationRead(actor: PostActor, id: number) {
  const result = await prisma.notification.updateMany({
    where: { id, userId: actor.id, readAt: null },
    data: { readAt: new Date() },
  })
  return { updated: result.count }
}

async function tenantContractFor(actor: PostActor, contractId: number) {
  const contract = await prisma.contract.findUnique({
    where: { id: contractId },
    include: { occupants: { select: { tenantId: true } } },
  })
  if (!contract) return null
  const isTenant = contract.tenantId === actor.id || contract.occupants.some((o) => o.tenantId === actor.id)
  return isTenant ? contract : null
}

/**
 * US-115: Tenant of the ACTIVE contract (primary or occupant) creates a maintenance ticket with optional photos.
 */
export async function createMaintenanceRequest(
  actor: PostActor,
  input: { contractId: number | string; description: string; photos?: string[] }
) {
  const contractId = Number(input.contractId)
  if (!Number.isInteger(contractId) || contractId <= 0) {
    throw new PostServiceError(400, 'INVALID_CONTRACT', 'Mã hợp đồng không hợp lệ')
  }
  const description = sanitizePlainText(String(input.description || ''))
  if (description.length < 5 || description.length > 1000) {
    throw new PostServiceError(400, 'INVALID_DESCRIPTION', 'Mô tả sự cố phải từ 5 đến 1000 ký tự')
  }
  const photos = input.photos ? validatePhotoUrls(input.photos).slice(0, 5) : []

  const contract = await tenantContractFor(actor, contractId)
  if (!contract) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không phải người thuê của hợp đồng này')
  }
  if (contract.status !== 'ACTIVE') {
    throw new PostServiceError(409, 'CONTRACT_NOT_ACTIVE', 'Chỉ gửi yêu cầu bảo trì cho hợp đồng đang hiệu lực')
  }

  return prisma.maintenanceRequest.create({
    data: {
      contractId,
      roomId: contract.roomId,
      tenantId: actor.id,
      description,
      photos: photos.length > 0 ? photos : Prisma.JsonNull,
      status: 'OPEN',
    },
  })
}

function serializeMaintenance(m: Prisma.MaintenanceRequestGetPayload<{ include: { contract: { select: { landlordId: true; room: { select: { roomNumber: true; house: { select: { name: true } } } } } } } }>) {
  return {
    id: m.id,
    contractId: m.contractId,
    roomId: m.roomId,
    roomNumber: m.contract.room.roomNumber,
    houseName: m.contract.room.house.name,
    tenantId: m.tenantId,
    description: m.description,
    photos: Array.isArray(m.photos) ? (m.photos as string[]) : [],
    status: m.status,
    handledBy: m.handledBy,
    resolutionNote: m.resolutionNote,
    resolvedAt: m.resolvedAt,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  }
}

const MAINT_INCLUDE = {
  contract: { select: { landlordId: true, room: { select: { roomNumber: true, house: { select: { name: true } } } } } },
} as const

export async function listMaintenanceRequests(actor: PostActor, status?: string) {
  const where: Prisma.MaintenanceRequestWhereInput = {}
  if (status && MAINTENANCE_STATUSES.includes(status.toUpperCase() as (typeof MAINTENANCE_STATUSES)[number])) {
    where.status = status.toUpperCase()
  }
  // A user sees tickets they raised as tenant, plus tickets on contracts they own as landlord.
  where.OR = [{ tenantId: actor.id }, { contract: { landlordId: actor.id } }]
  const rows = await prisma.maintenanceRequest.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: MAINT_INCLUDE,
  })
  return rows.map((r) => ({ ...serializeMaintenance(r), isOwner: r.contract.landlordId === actor.id }))
}

/**
 * US-116: Landlord updates ticket progress (OPEN/IN_PROGRESS/RESOLVED) and the handler is recorded.
 */
export async function updateMaintenanceStatus(
  actor: PostActor,
  id: number,
  input: { status: string; note?: string }
) {
  const status = String(input.status || '').toUpperCase()
  if (!MAINTENANCE_STATUSES.includes(status as (typeof MAINTENANCE_STATUSES)[number])) {
    throw new PostServiceError(400, 'INVALID_STATUS', 'Trạng thái phải là OPEN, IN_PROGRESS hoặc RESOLVED')
  }
  const note = input.note ? sanitizePlainText(String(input.note)).slice(0, 500) : null

  const existing = await prisma.maintenanceRequest.findUnique({ where: { id }, include: MAINT_INCLUDE })
  if (!existing) {
    throw new PostServiceError(404, 'REQUEST_NOT_FOUND', 'Không tìm thấy yêu cầu bảo trì')
  }
  if (existing.contract.landlordId !== actor.id && !actor.roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ chủ trọ của hợp đồng mới được cập nhật tiến độ bảo trì')
  }
  if (status === 'RESOLVED' && (!note || note.length < 3)) {
    throw new PostServiceError(400, 'RESOLUTION_REQUIRED', 'Cần ghi chú kết quả xử lý khi đánh dấu RESOLVED')
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.maintenanceRequest.update({
      where: { id },
      data: {
        status,
        handledBy: actor.id,
        resolutionNote: note ?? existing.resolutionNote,
        resolvedAt: status === 'RESOLVED' ? new Date() : null,
      },
      include: MAINT_INCLUDE,
    })
    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'MAINTENANCE_STATUS_CHANGED',
        resource: 'maintenance_request',
        resourceId: id,
        changes: JSON.stringify({ from: existing.status, to: status, note }),
      },
    })
    await createNotification(
      existing.tenantId,
      {
        type: 'MAINTENANCE_UPDATE',
        title: 'Cập nhật yêu cầu bảo trì',
        body: `Yêu cầu bảo trì phòng ${existing.contract.room.roomNumber} chuyển sang ${status}.${note ? ' Ghi chú: ' + note : ''}`,
        linkUrl: '/maintenance',
      },
      tx
    )
    return serializeMaintenance(updated)
  })
}
