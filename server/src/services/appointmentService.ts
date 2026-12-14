import { prisma } from '../index.js'
import { createNotification } from './moderationService.js'
import { PostActor, PostServiceError, sanitizePlainText } from './postService.js'

export const APPOINTMENT_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED'] as const
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number]

/**
 * CHỨC NĂNG 1 (Hoàng Minh Triều): Đặt lịch hẹn xem phòng từ bài đăng công khai
 * - Kiểm tra bài đăng tồn tại và đang công khai (PUBLISHED)
 * - Không cho tự đặt lịch trên bài của chính mình
 * - Kiểm tra thời gian hẹn nằm ở tương lai và số điện thoại hợp lệ
 */
export async function createViewingAppointment(
  actor: PostActor,
  input: {
    postId: number | string
    scheduledAt: string
    contactPhone: string
    note?: string
  }
) {
  const postId = Number(input.postId)
  if (!Number.isInteger(postId) || postId <= 0) {
    throw new PostServiceError(400, 'INVALID_POST_ID', 'Mã bài đăng không hợp lệ')
  }

  // 1. Tìm bài đăng cần đặt lịch xem
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, title: true, status: true, type: true },
  })
  if (!post || post.status !== 'PUBLISHED') {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng công khai để đặt lịch')
  }
  if (post.authorId === actor.id) {
    throw new PostServiceError(400, 'CANNOT_BOOK_OWN_POST', 'Bạn không thể tự đặt lịch xem bài đăng của chính mình')
  }

  // 2. Kiểm tra ngày giờ hẹn phải ở tương lai
  const scheduledDate = new Date(String(input.scheduledAt || ''))
  if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
    throw new PostServiceError(400, 'INVALID_SCHEDULE_TIME', 'Thời gian hẹn xem phòng phải lớn hơn thời điểm hiện tại')
  }

  // 3. Kiểm tra số điện thoại liên hệ (9 - 15 chữ số)
  const phone = sanitizePlainText(String(input.contactPhone || '')).replace(/\s+/g, '')
  if (!/^[0-9+]{9,15}$/.test(phone)) {
    throw new PostServiceError(400, 'INVALID_PHONE', 'Số điện thoại liên hệ phải gồm từ 9 đến 15 chữ số')
  }

  const note = input.note ? sanitizePlainText(String(input.note)).slice(0, 500) : null

  // 4. Tránh đặt trùng lịch đang chờ duyệt (PENDING) trên cùng bài đăng
  const duplicatePending = await prisma.viewingAppointment.findFirst({
    where: { postId, seekerId: actor.id, status: 'PENDING' },
    select: { id: true },
  })
  if (duplicatePending) {
    throw new PostServiceError(
      409,
      'DUPLICATE_PENDING_APPOINTMENT',
      'Bạn đã có một lịch hẹn đang chờ xác nhận cho bài đăng này'
    )
  }

  // 5. Lưu vào bảng viewing_appointment và tạo thông báo cho người đăng tin
  const created = await prisma.viewingAppointment.create({
    data: {
      postId: post.id,
      seekerId: actor.id,
      ownerId: post.authorId,
      scheduledAt: scheduledDate,
      contactPhone: phone,
      note,
      status: 'PENDING',
    },
    include: {
      post: { select: { id: true, title: true, location: true, price: true, isDemo: true } },
      seeker: { select: { id: true, fullName: true, email: true } },
    },
  })

  await createNotification(post.authorId, {
    type: 'APPOINTMENT_CREATED',
    title: 'Có lịch hẹn xem phòng mới',
    body: `${created.seeker.fullName} đã đặt lịch xem "${post.title}" vào ${scheduledDate.toLocaleString('vi-VN')}.`,
    linkUrl: '/appointments',
    postId: post.id,
  }).catch(() => {})

  return serializeAppointment(created)
}

/**
 * Lấy danh sách lịch hẹn liên quan đến tài khoản đang đăng nhập:
 * - roleFilter = 'incoming' -> lịch khách đặt vào bài đăng của mình (ownerId = actor.id)
 * - roleFilter = 'outgoing' -> lịch mình đi đặt xem phòng (seekerId = actor.id)
 * - mặc định trả cả hai nhóm kèm bộ lọc trạng thái (status)
 */
export async function listMyAppointments(
  actor: PostActor,
  query: { status?: string; view?: 'incoming' | 'outgoing' | 'all' }
) {
  const statusFilter =
    query.status && APPOINTMENT_STATUSES.includes(query.status.toUpperCase() as AppointmentStatus)
      ? query.status.toUpperCase()
      : undefined

  const ownershipCondition =
    query.view === 'incoming'
      ? { ownerId: actor.id }
      : query.view === 'outgoing'
        ? { seekerId: actor.id }
        : { OR: [{ ownerId: actor.id }, { seekerId: actor.id }] }

  const rows = await prisma.viewingAppointment.findMany({
    where: {
      ...ownershipCondition,
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    orderBy: [{ scheduledAt: 'asc' }, { id: 'desc' }],
    include: {
      post: { select: { id: true, title: true, location: true, price: true, isDemo: true } },
      seeker: { select: { id: true, fullName: true, email: true } },
    },
  })

  return rows.map(serializeAppointment)
}

/**
 * Cập nhật trạng thái lịch hẹn:
 * - Người đăng bài (ownerId): được chuyển sang CONFIRMED (Xác nhận) hoặc REJECTED (Từ chối) kèm lời nhắn ownerReply
 * - Người đặt lịch (seekerId): được chuyển sang CANCELLED (Hủy lịch)
 * - Người lạ: trả lỗi 403 FORBIDDEN
 */
export async function updateAppointmentStatus(
  actor: PostActor,
  appointmentId: number,
  input: { status: string; ownerReply?: string }
) {
  const existing = await prisma.viewingAppointment.findUnique({
    where: { id: appointmentId },
    include: {
      post: { select: { id: true, title: true } },
    },
  })
  if (!existing) {
    throw new PostServiceError(404, 'APPOINTMENT_NOT_FOUND', 'Không tìm thấy lịch hẹn')
  }

  const nextStatus = String(input.status || '').trim().toUpperCase() as AppointmentStatus
  if (!APPOINTMENT_STATUSES.includes(nextStatus) || nextStatus === 'PENDING') {
    throw new PostServiceError(400, 'INVALID_STATUS', 'Trạng thái cập nhật phải là CONFIRMED, REJECTED hoặc CANCELLED')
  }

  const isOwner = existing.ownerId === actor.id
  const isSeeker = existing.seekerId === actor.id

  if (!isOwner && !isSeeker) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không có quyền thao tác trên lịch hẹn này')
  }

  if ((nextStatus === 'CONFIRMED' || nextStatus === 'REJECTED') && !isOwner) {
    throw new PostServiceError(403, 'ONLY_OWNER_CAN_DECIDE', 'Chỉ người đăng tin mới có quyền xác nhận hoặc từ chối lịch hẹn')
  }

  if (nextStatus === 'CANCELLED' && !isSeeker) {
    throw new PostServiceError(403, 'ONLY_SEEKER_CAN_CANCEL', 'Chỉ người đặt lịch mới có thể hủy yêu cầu của mình')
  }

  const ownerReply =
    isOwner && input.ownerReply !== undefined
      ? sanitizePlainText(String(input.ownerReply)).slice(0, 500) || null
      : existing.ownerReply

  const updated = await prisma.viewingAppointment.update({
    where: { id: appointmentId },
    data: {
      status: nextStatus,
      ownerReply,
    },
    include: {
      post: { select: { id: true, title: true, location: true, price: true, isDemo: true } },
      seeker: { select: { id: true, fullName: true, email: true } },
    },
  })

  if (isOwner) {
    await createNotification(existing.seekerId, {
      type: 'APPOINTMENT_UPDATED',
      title: nextStatus === 'CONFIRMED' ? 'Lịch xem phòng đã được xác nhận' : 'Lịch xem phòng bị từ chối',
      body: `Lịch hẹn xem "${existing.post.title}" đã chuyển sang ${nextStatus}.${ownerReply ? ` Phản hồi: ${ownerReply}` : ''}`,
      linkUrl: '/appointments',
      postId: existing.postId,
    }).catch(() => {})
  }

  return serializeAppointment(updated)
}

function serializeAppointment(row: {
  id: number
  postId: number
  seekerId: number
  ownerId: number
  scheduledAt: Date
  contactPhone: string
  note: string | null
  status: string
  ownerReply: string | null
  createdAt: Date
  updatedAt: Date
  post: { id: number; title: string; location: string; price: any; isDemo: boolean }
  seeker: { id: number; fullName: string; email: string }
}) {
  return {
    id: row.id,
    postId: row.postId,
    seekerId: row.seekerId,
    ownerId: row.ownerId,
    scheduledAt: row.scheduledAt,
    contactPhone: row.contactPhone,
    note: row.note,
    status: row.status as AppointmentStatus,
    ownerReply: row.ownerReply,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    post: {
      id: row.post.id,
      title: row.post.title,
      location: row.post.location,
      price: row.post.price !== null ? Number(row.post.price) : null,
      isDemo: Boolean(row.post.isDemo),
    },
    seeker: {
      id: row.seeker.id,
      fullName: row.seeker.fullName,
    },
  }
}
