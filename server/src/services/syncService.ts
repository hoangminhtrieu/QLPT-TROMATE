import { Prisma, PrismaClient } from '@prisma/client'
import { PostActor, PostServiceError, sanitizePlainText, validatePhotoUrls } from './postService.js'

const prisma = new PrismaClient()

function extractRoomAmenities(inventory: unknown): string[] {
  if (!inventory || typeof inventory !== 'object') return []
  const inv = inventory as { amenities?: unknown }
  if (!Array.isArray(inv.amenities)) return []
  return inv.amenities.map((a) => sanitizePlainText(String(a))).filter(Boolean).slice(0, 20)
}

function buildMissingFields(room: { monthlyRent: number; area: number | null; photoCount: number }, extraPhotos: string[] = []) {
  const missing: Array<'monthlyRent' | 'area' | 'photos'> = []
  if (!Number.isFinite(room.monthlyRent) || room.monthlyRent <= 0) missing.push('monthlyRent')
  if (room.area === null || !Number.isFinite(room.area) || room.area <= 0) missing.push('area')
  if (room.photoCount === 0 && extraPhotos.length === 0) missing.push('photos')
  return missing
}

/**
 * US-091: Preview a listing generated from an AVAILABLE room.
 * Strictly returns ONLY public-safe fields (never CCCD, contracts, or tenant PII).
 */
export async function previewRoomListing(actor: PostActor, roomId: number) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      houseId: true,
      roomNumber: true,
      monthlyRent: true,
      area: true,
      capacity: true,
      status: true,
      isHidden: true,
      description: true,
      inventory: true,
      house: {
        select: { id: true, ownerId: true, name: true, address: true, status: true },
      },
      photos: { select: { id: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: 10 },
      _count: { select: { photos: true } },
    },
  })

  if (!room) {
    throw new PostServiceError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng')
  }

  const isAdmin = actor.roles.includes('ADMIN')
  const isOwner = room.house.ownerId === actor.id
  let isActiveCtv = false
  if (!isAdmin && !isOwner) {
    const collab = await prisma.houseCollaborator.findFirst({
      where: { userId: actor.id, houseId: room.houseId, status: 'ACTIVE' },
      select: { id: true },
    })
    isActiveCtv = Boolean(collab)
  }

  if (!isAdmin && !isOwner && !isActiveCtv) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không có quyền xem trước tin đăng cho phòng này')
  }

  const activeContract = await prisma.contract.findFirst({
    where: { roomId: room.id, status: 'ACTIVE' },
    select: { id: true },
  })

  const existingActivePost = await prisma.post.findFirst({
    where: { roomId: room.id, status: { in: ['PUBLISHED', 'DRAFT'] } },
    orderBy: { id: 'desc' },
    select: { id: true, title: true, status: true, needsUpdate: true, needsUpdateReason: true },
  })

  const missingFields = buildMissingFields({
    monthlyRent: room.monthlyRent,
    area: room.area,
    photoCount: room._count.photos,
  })

  const amenities = extractRoomAmenities(room.inventory)
  const canPublish =
    room.house.status === 'ACTIVE' &&
    room.status === 'AVAILABLE' &&
    !room.isHidden &&
    !activeContract &&
    missingFields.length === 0

  return {
    roomId: room.id,
    houseId: room.house.id,
    houseName: room.house.name,
    roomNumber: room.roomNumber,
    roomStatus: room.status,
    isHidden: room.isHidden,
    hasActiveContract: Boolean(activeContract),
    suggestedTitle: `Cho thuê phòng ${room.roomNumber} - ${room.house.name}`,
    suggestedContent:
      room.description?.trim() ||
      `Phòng ${room.roomNumber} tại ${room.house.name} (${room.house.address}), diện tích ${room.area ?? 'đang cập nhật'} m², sẵn sàng dọn vào ở ngay.`,
    price: room.monthlyRent,
    area: room.area,
    capacity: room.capacity,
    location: room.house.address,
    photoCount: room._count.photos,
    photoUrls: room.photos.map((p) => `/api/v1/posts/room-photos/${p.id}`),
    amenities,
    missingFields,
    canPublish,
    existingActivePost,
  }
}

/**
 * US-092, US-093 & US-040: 1-Click Publish from an AVAILABLE room.
 * - Owner-only
 * - Row lock on `room` prevents concurrent duplicate posts
 * - Blocks hidden, occupied/maintenance, active-contract, or incomplete rooms (US-040)
 * - Blocks duplicate active post unless `updateExisting === true` (US-093)
 */
export async function oneClickPublishRoom(
  actor: PostActor,
  roomId: number,
  input: {
    title?: string
    content?: string
    roomType?: string | null
    depositAmount?: number | string | null
    minLeaseMonths?: number | string | null
    noticeDays?: number | string | null
    photos?: string[]
    updateExisting?: boolean
  } = {}
) {
  const extraPhotos = input.photos ? validatePhotoUrls(input.photos) : []
  const depositDec =
    input.depositAmount !== undefined && input.depositAmount !== null && input.depositAmount !== ''
      ? (() => {
          const n = Number(input.depositAmount)
          if (!Number.isFinite(n) || n < 0) {
            throw new PostServiceError(400, 'INVALID_DEPOSIT', 'Tiền đặt cọc không hợp lệ')
          }
          return new Prisma.Decimal(n.toFixed(2))
        })()
      : null
  const minLeaseMonths =
    input.minLeaseMonths !== undefined && input.minLeaseMonths !== null && input.minLeaseMonths !== ''
      ? (() => {
          const n = Number(input.minLeaseMonths)
          if (!Number.isInteger(n) || n < 1 || n > 120) {
            throw new PostServiceError(400, 'INVALID_MIN_LEASE', 'Thời hạn thuê tối thiểu phải từ 1 đến 120 tháng')
          }
          return n
        })()
      : null
  const noticeDays =
    input.noticeDays !== undefined && input.noticeDays !== null && input.noticeDays !== ''
      ? (() => {
          const n = Number(input.noticeDays)
          if (!Number.isInteger(n) || n < 0 || n > 365) {
            throw new PostServiceError(400, 'INVALID_NOTICE_DAYS', 'Số ngày báo trước phải từ 0 đến 365 ngày')
          }
          return n
        })()
      : null

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM room WHERE id = ${roomId} FOR UPDATE`

    const room = await tx.room.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        houseId: true,
        roomNumber: true,
        monthlyRent: true,
        area: true,
        capacity: true,
        status: true,
        isHidden: true,
        description: true,
        inventory: true,
        house: { select: { id: true, ownerId: true, name: true, address: true, status: true } },
        photos: { select: { id: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: 10 },
        _count: { select: { photos: true } },
      },
    })

    if (!room) {
      throw new PostServiceError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng')
    }
    if (room.house.ownerId !== actor.id && !actor.roles.includes('ADMIN')) {
      throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ chủ trọ sở hữu phòng mới được xuất bản một chạm')
    }
    if (room.house.status !== 'ACTIVE') {
      throw new PostServiceError(400, 'HOUSE_INACTIVE', 'Khu trọ đang ngưng hoạt động')
    }
    if (room.isHidden) {
      throw new PostServiceError(400, 'ROOM_HIDDEN', 'Phòng đang được đánh dấu ẩn khỏi danh sách công khai')
    }
    if (room.status !== 'AVAILABLE') {
      throw new PostServiceError(400, 'ROOM_NOT_AVAILABLE', `Chỉ phòng AVAILABLE mới được đăng một chạm (hiện tại: ${room.status})`)
    }

    const activeContract = await tx.contract.findFirst({
      where: { roomId: room.id, status: 'ACTIVE' },
      select: { id: true },
    })
    if (activeContract) {
      throw new PostServiceError(409, 'ACTIVE_CONTRACT_EXISTS', 'Phòng đang có hợp đồng hiệu lực, không thể xuất bản')
    }

    // US-040: Block 1-click sync publish if required room fields are missing
    const missingFields = buildMissingFields(
      { monthlyRent: room.monthlyRent, area: room.area, photoCount: room._count.photos },
      extraPhotos
    )
    if (missingFields.length > 0) {
      throw new PostServiceError(
        400,
        'ROOM_INCOMPLETE_FOR_SYNC',
        `Phòng thiếu dữ liệu bắt buộc trước khi đăng đồng bộ: ${missingFields.join(', ')}`
      )
    }

    const amenities = extractRoomAmenities(room.inventory)
    const snapshot = {
      roomId: room.id,
      roomNumber: room.roomNumber,
      houseName: room.house.name,
      address: room.house.address,
      monthlyRent: room.monthlyRent,
      area: room.area,
      capacity: room.capacity,
      photoCount: room._count.photos,
      amenities,
      syncedAt: new Date().toISOString(),
    }

    const existingActive = await tx.post.findFirst({
      where: { roomId: room.id, status: { in: ['PUBLISHED', 'DRAFT'] } },
      orderBy: { id: 'desc' },
    })

    // US-093: Prevent duplicate active listings; allow explicit updateExisting
    if (existingActive && !input.updateExisting) {
      throw new PostServiceError(
        409,
        'DUPLICATE_ACTIVE_LISTING',
        `Phòng ${room.roomNumber} đã có bài đăng đang hoạt động (#${existingActive.id}). Hãy cập nhật bài hiện có thay vì tạo trùng.`
      )
    }

    const title = sanitizePlainText(input.title || `Cho thuê phòng ${room.roomNumber} - ${room.house.name}`).slice(0, 150)
    const content = sanitizePlainText(
      input.content ||
        room.description ||
        `Phòng ${room.roomNumber} tại ${room.house.name} (${room.house.address}), diện tích ${room.area} m², giá ${room.monthlyRent.toLocaleString('vi-VN')} đ/tháng.`
    )
    const roomType = input.roomType ? sanitizePlainText(input.roomType).slice(0, 50) : 'Phòng đơn'
    const syncedRoomPhotoUrls = room.photos.map((p) => `/api/v1/posts/room-photos/${p.id}`)
    const finalPhotos =
      extraPhotos.length > 0
        ? extraPhotos
        : syncedRoomPhotoUrls.length > 0
          ? syncedRoomPhotoUrls
          : ['/images/hero-residence.jpg']

    if (existingActive && input.updateExisting) {
      await tx.postPhoto.deleteMany({ where: { postId: existingActive.id } })
      const updated = await tx.post.update({
        where: { id: existingActive.id },
        data: {
          title: input.title ? title : existingActive.title,
          content: input.content ? content : existingActive.content,
          price: new Prisma.Decimal(room.monthlyRent.toFixed(2)),
          ...(input.depositAmount !== undefined ? { depositAmount: depositDec } : {}),
          ...(input.minLeaseMonths !== undefined ? { minLeaseMonths } : {}),
          ...(input.noticeDays !== undefined ? { noticeDays } : {}),
          area: room.area !== null ? new Prisma.Decimal(room.area.toFixed(2)) : null,
          location: room.house.address,
          amenities: amenities.length > 0 ? amenities : Prisma.JsonNull,
          status: 'PUBLISHED',
          needsUpdate: false,
          needsUpdateReason: null,
          syncSnapshot: snapshot,
          photos: {
            create: finalPhotos.map((url, idx) => ({ url, sortOrder: idx })),
          },
        },
      })
      await tx.auditLog.create({
        data: {
          userId: actor.id,
          action: 'ONE_CLICK_SYNC_UPDATE',
          resource: 'post',
          resourceId: updated.id,
          changes: JSON.stringify({ roomId: room.id, snapshot }),
        },
      })
      return { post: updated, action: 'UPDATED' as const }
    }

    const created = await tx.post.create({
      data: {
        authorId: actor.id,
        roomId: room.id,
        type: 'FOR_RENT',
        title,
        content,
        price: new Prisma.Decimal(room.monthlyRent.toFixed(2)),
        depositAmount: depositDec,
        minLeaseMonths,
        noticeDays,
        area: room.area !== null ? new Prisma.Decimal(room.area.toFixed(2)) : null,
        location: room.house.address,
        roomType,
        amenities: amenities.length > 0 ? amenities : Prisma.JsonNull,
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
        needsUpdate: false,
        syncSnapshot: snapshot,
        photos: {
          create: finalPhotos.map((url, idx) => ({ url, sortOrder: idx })),
        },
      },
    })

    await tx.listingRoomLink.create({
      data: { roomId: room.id, postId: created.id, isPrimary: true },
    })

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'ONE_CLICK_PUBLISH',
        resource: 'post',
        resourceId: created.id,
        changes: JSON.stringify({ roomId: room.id, snapshot }),
      },
    })

    return { post: created, action: 'CREATED' as const }
  })
}

/**
 * US-096: Reopen a RENTED / HIDDEN / CLOSED listing when the room is AVAILABLE again.
 * Requires explicit confirmPreview === true and writes an AuditLog entry.
 */
export async function reopenSyncedPost(
  actor: PostActor,
  postId: number,
  input: { confirmPreview?: boolean; refreshFromRoom?: boolean }
) {
  if (!input.confirmPreview) {
    throw new PostServiceError(400, 'PREVIEW_CONFIRMATION_REQUIRED', 'Vui lòng xác nhận xem trước thông tin trước khi mở lại bài đăng')
  }

  return prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({ where: { id: postId } })
    if (!post) {
      throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
    }
    if (post.authorId !== actor.id && !actor.roles.includes('ADMIN')) {
      throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ tác giả hoặc chủ trọ mới được mở lại bài đăng này')
    }
    if (!post.roomId) {
      throw new PostServiceError(400, 'NO_LINKED_ROOM', 'Bài đăng không liên kết với phòng nguồn')
    }
    if (!['RENTED', 'HIDDEN', 'CLOSED'].includes(post.status)) {
      throw new PostServiceError(400, 'INVALID_REOPEN_STATUS', `Không thể mở lại bài đang ở trạng thái ${post.status}`)
    }

    await tx.$queryRaw`SELECT id FROM room WHERE id = ${post.roomId} FOR UPDATE`

    const room = await tx.room.findUnique({
      where: { id: post.roomId },
      select: {
        id: true,
        roomNumber: true,
        monthlyRent: true,
        area: true,
        status: true,
        isHidden: true,
        house: { select: { ownerId: true, name: true, address: true, status: true } },
      },
    })

    if (!room || room.house.status !== 'ACTIVE') {
      throw new PostServiceError(400, 'HOUSE_INACTIVE', 'Phòng hoặc khu trọ không còn hoạt động')
    }
    if (room.house.ownerId !== actor.id && !actor.roles.includes('ADMIN')) {
      throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không phải chủ sở hữu phòng này')
    }
    if (room.isHidden || room.status !== 'AVAILABLE') {
      throw new PostServiceError(400, 'ROOM_NOT_AVAILABLE', 'Chỉ được mở lại bài khi phòng đang ở trạng thái AVAILABLE và không bị ẩn')
    }

    const activeContract = await tx.contract.findFirst({
      where: { roomId: room.id, status: 'ACTIVE' },
      select: { id: true },
    })
    if (activeContract) {
      throw new PostServiceError(409, 'ACTIVE_CONTRACT_EXISTS', 'Phòng vẫn đang có hợp đồng hiệu lực')
    }

    const previousStatus = post.status
    const updateData: Prisma.PostUpdateInput = {
      status: 'PUBLISHED',
      needsUpdate: false,
      needsUpdateReason: null,
    }
    if (input.refreshFromRoom) {
      updateData.price = new Prisma.Decimal(room.monthlyRent.toFixed(2))
      updateData.area = room.area !== null ? new Prisma.Decimal(room.area.toFixed(2)) : null
      updateData.location = room.house.address
    }

    const updated = await tx.post.update({ where: { id: postId }, data: updateData })

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'POST_REOPENED',
        resource: 'post',
        resourceId: postId,
        changes: JSON.stringify({ roomId: room.id, previousStatus, newStatus: 'PUBLISHED', refreshFromRoom: Boolean(input.refreshFromRoom) }),
      },
    })

    return updated
  })
}

/**
 * US-095: Acknowledge/dismiss needsUpdate alert without overwriting author edits.
 */
export async function dismissPostUpdateWarning(actor: PostActor, postId: number) {
  const post = await prisma.post.findUnique({ where: { id: postId } })
  if (!post) throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  if (post.authorId !== actor.id && !actor.roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ tác giả mới được bỏ qua cảnh báo cập nhật')
  }
  return prisma.post.update({
    where: { id: postId },
    data: { needsUpdate: false, needsUpdateReason: null },
  })
}
