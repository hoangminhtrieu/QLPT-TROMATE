import { randomBytes } from 'node:crypto'
import { Prisma, PrismaClient } from '@prisma/client'
import { PostActor, PostServiceError, sanitizePlainText, validatePhotoUrls } from './postService.js'

const prisma = new PrismaClient()

export const LEAD_STATUSES = ['NEW', 'CONTACTED', 'VIEWED', 'CONVERTED', 'CANCELLED'] as const
export const COMMISSION_STATUSES = ['UNPAID', 'PENDING_CONFIRMATION', 'PAID'] as const

/**
 * US-097: Landlord invites a CTV to partner on a specific house (INVITED -> accept -> ACTIVE -> revoke -> REVOKED).
 * Strictly never exposes financial figures to CTVs.
 */
export async function inviteCollaborator(actor: PostActor, houseId: number, email: string) {
  const house = await prisma.house.findFirst({
    where: { id: houseId, ownerId: actor.id, status: 'ACTIVE' },
    select: { id: true, name: true, address: true },
  })
  if (!house) {
    throw new PostServiceError(404, 'HOUSE_NOT_FOUND', 'Không tìm thấy khu trọ đang hoạt động thuộc quyền sở hữu của bạn')
  }

  const normalizedEmail = String(email || '').trim().toLowerCase()
  if (!normalizedEmail) {
    throw new PostServiceError(400, 'EMAIL_REQUIRED', 'Vui lòng nhập email cộng tác viên')
  }

  const target = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, fullName: true, roles: true, status: true },
  })
  if (!target || target.status !== 'ACTIVE') {
    throw new PostServiceError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản CTV đang hoạt động với email này')
  }
  if (target.id === actor.id) {
    throw new PostServiceError(400, 'SELF_INVITE_NOT_ALLOWED', 'Không thể tự mời chính mình làm CTV')
  }

  const existing = await prisma.houseCollaborator.findUnique({
    where: { userId_houseId: { userId: target.id, houseId } },
  })

  if (existing && existing.status === 'ACTIVE') {
    throw new PostServiceError(409, 'ALREADY_PARTNERED', 'Cộng tác viên này đã đang liên kết với khu trọ')
  }

  const partnership = existing
    ? await prisma.houseCollaborator.update({
        where: { id: existing.id },
        data: { status: 'INVITED', invitedBy: actor.id, acceptedAt: null, revokedAt: null },
        include: {
          house: { select: { id: true, name: true, address: true } },
          user: { select: { id: true, fullName: true, email: true } },
        },
      })
    : await prisma.houseCollaborator.create({
        data: { userId: target.id, houseId, status: 'INVITED', invitedBy: actor.id },
        include: {
          house: { select: { id: true, name: true, address: true } },
          user: { select: { id: true, fullName: true, email: true } },
        },
      })

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: 'CTV_PARTNERSHIP_INVITED',
      resource: 'house_collaborator',
      resourceId: partnership.id,
      changes: JSON.stringify({ houseId, ctvId: target.id, status: 'INVITED' }),
    },
  })

  return partnership
}

export async function acceptPartnership(actor: PostActor, partnershipId: number) {
  const existing = await prisma.houseCollaborator.findUnique({ where: { id: partnershipId } })
  if (!existing) {
    throw new PostServiceError(404, 'PARTNERSHIP_NOT_FOUND', 'Không tìm thấy lời mời hợp tác')
  }
  if (existing.userId !== actor.id) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ cộng tác viên được mời mới có quyền chấp nhận')
  }
  if (existing.status !== 'INVITED') {
    throw new PostServiceError(409, 'INVALID_PARTNERSHIP_STATE', `Lời mời hiện đang ở trạng thái ${existing.status}`)
  }

  const updated = await prisma.houseCollaborator.update({
    where: { id: partnershipId },
    data: { status: 'ACTIVE', acceptedAt: new Date() },
    include: {
      house: { select: { id: true, name: true, address: true } },
      user: { select: { id: true, fullName: true, email: true } },
    },
  })

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: 'CTV_PARTNERSHIP_ACCEPTED',
      resource: 'house_collaborator',
      resourceId: updated.id,
      changes: JSON.stringify({ houseId: updated.houseId, status: 'ACTIVE' }),
    },
  })

  return updated
}

export async function revokePartnership(actor: PostActor, partnershipId: number) {
  const existing = await prisma.houseCollaborator.findUnique({
    where: { id: partnershipId },
    include: { house: { select: { ownerId: true } } },
  })
  if (!existing) {
    throw new PostServiceError(404, 'PARTNERSHIP_NOT_FOUND', 'Không tìm thấy liên kết cộng tác viên')
  }
  if (existing.house.ownerId !== actor.id && !actor.roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ chủ khu trọ mới có quyền thu hồi liên kết CTV')
  }

  const updated = await prisma.houseCollaborator.update({
    where: { id: partnershipId },
    data: { status: 'REVOKED', revokedAt: new Date() },
    include: {
      house: { select: { id: true, name: true, address: true } },
      user: { select: { id: true, fullName: true, email: true } },
    },
  })

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: 'CTV_PARTNERSHIP_REVOKED',
      resource: 'house_collaborator',
      resourceId: updated.id,
      changes: JSON.stringify({ houseId: updated.houseId, ctvId: updated.userId, status: 'REVOKED' }),
    },
  })

  return updated
}

export async function listPartnerships(actor: PostActor) {
  const [asLandlord, asCtv] = await Promise.all([
    prisma.houseCollaborator.findMany({
      where: { house: { ownerId: actor.id } },
      orderBy: { createdAt: 'desc' },
      include: {
        house: { select: { id: true, name: true, address: true, status: true } },
        user: { select: { id: true, fullName: true, email: true } },
      },
    }),
    prisma.houseCollaborator.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'desc' },
      include: {
        house: { select: { id: true, name: true, address: true, status: true } },
      },
    }),
  ])

  return { asLandlord, asCtv }
}

/**
 * US-098: CTV room pool — strictly public fields of AVAILABLE & non-hidden rooms
 * from ACTIVE partnerships only. Zero financial data, zero contracts, zero tenant PII.
 */
export async function listCollaboratorPool(actor: PostActor) {
  const activePartnerships = await prisma.houseCollaborator.findMany({
    where: { userId: actor.id, status: 'ACTIVE', house: { status: 'ACTIVE' } },
    select: { houseId: true },
  })
  const houseIds = activePartnerships.map((p) => p.houseId)
  if (houseIds.length === 0) return []

  const rooms = await prisma.room.findMany({
    where: {
      houseId: { in: houseIds },
      status: 'AVAILABLE',
      isHidden: false,
      contracts: { none: { status: 'ACTIVE' } },
    },
    orderBy: [{ houseId: 'asc' }, { roomNumber: 'asc' }],
    select: {
      id: true,
      roomNumber: true,
      monthlyRent: true,
      area: true,
      capacity: true,
      description: true,
      house: { select: { id: true, name: true, address: true } },
      _count: { select: { photos: true } },
    },
  })

  return rooms.map((r) => ({
    roomId: r.id,
    roomNumber: r.roomNumber,
    monthlyRent: r.monthlyRent,
    area: r.area,
    capacity: r.capacity,
    description: r.description,
    houseId: r.house.id,
    houseName: r.house.name,
    houseAddress: r.house.address,
    photoCount: r._count.photos,
  }))
}

/**
 * US-099: CTV publishes a FOR_RENT post with a unique referralCode for an authorized ACTIVE partnership room.
 * Does NOT grant room edit/delete rights.
 */
export async function publishCollaboratorPost(
  actor: PostActor,
  roomId: number,
  input: {
    title?: string
    content?: string
    roomType?: string | null
    photos?: string[]
  } = {}
) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      houseId: true,
      roomNumber: true,
      monthlyRent: true,
      area: true,
      status: true,
      isHidden: true,
      description: true,
      house: { select: { id: true, ownerId: true, name: true, address: true, status: true } },
      photos: { select: { id: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: 10 },
    },
  })

  if (!room || room.house.status !== 'ACTIVE') {
    throw new PostServiceError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng hợp lệ')
  }

  const partnership = await prisma.houseCollaborator.findFirst({
    where: { userId: actor.id, houseId: room.houseId, status: 'ACTIVE' },
    select: { id: true },
  })
  if (!partnership) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không có quyền CTV đang hiệu lực với khu trọ này')
  }

  if (room.isHidden || room.status !== 'AVAILABLE') {
    throw new PostServiceError(400, 'ROOM_NOT_AVAILABLE', 'Phòng không còn trống hoặc đang bị ẩn')
  }

  const activeContract = await prisma.contract.findFirst({
    where: { roomId: room.id, status: 'ACTIVE' },
    select: { id: true },
  })
  if (activeContract) {
    throw new PostServiceError(409, 'ACTIVE_CONTRACT_EXISTS', 'Phòng đang có hợp đồng thuê hiệu lực, không thể đăng bài')
  }

  const syncedRoomPhotos = room.photos.map((p) => `/api/v1/posts/room-photos/${p.id}`)
  const photos = input.photos
    ? validatePhotoUrls(input.photos)
    : syncedRoomPhotos.length > 0
      ? syncedRoomPhotos
      : ['/images/hero-residence.jpg']
  const referralCode = `REF-${room.houseId}-${room.id}-${randomBytes(3).toString('hex').toUpperCase()}`
  const title = sanitizePlainText(input.title || `Cho thuê phòng ${room.roomNumber} - ${room.house.name}`).slice(0, 150)
  const content = sanitizePlainText(
    input.content ||
      room.description ||
      `Phòng ${room.roomNumber} tại ${room.house.name} (${room.house.address}), liên hệ qua TrọMate với mã giới thiệu ${referralCode}.`
  )

  const post = await prisma.$transaction(async (tx) => {
    const created = await tx.post.create({
      data: {
        authorId: actor.id,
        roomId: room.id,
        type: 'FOR_RENT',
        title,
        content,
        price: new Prisma.Decimal(room.monthlyRent.toFixed(2)),
        area: room.area !== null ? new Prisma.Decimal(room.area.toFixed(2)) : null,
        location: room.house.address,
        roomType: input.roomType ? sanitizePlainText(input.roomType).slice(0, 50) : 'Studio',
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
        referralCode,
        photos: { create: photos.map((url, idx) => ({ url, sortOrder: idx })) },
      },
    })

    await tx.listingRoomLink.create({
      data: { roomId: room.id, postId: created.id, isPrimary: false },
    })

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: 'CTV_REFERRAL_POST_PUBLISHED',
        resource: 'post',
        resourceId: created.id,
        changes: JSON.stringify({ roomId: room.id, referralCode }),
      },
    })

    return created
  })

  return post
}

/**
 * US-099 & US-100: Record a seeker inquiry/lead tied to a CTV referralCode.
 * Commission status ALWAYS starts as UNPAID (never auto-confirmed as PAID).
 */
export async function createReferralLead(
  input: {
    referralCode: string
    seekerName: string
    seekerContact: string
    note?: string
  },
  seekerId?: number
) {
  const code = sanitizePlainText(String(input.referralCode || '')).toUpperCase()
  if (!code) {
    throw new PostServiceError(400, 'REFERRAL_CODE_REQUIRED', 'Mã giới thiệu là bắt buộc')
  }

  const post = await prisma.post.findUnique({
    where: { referralCode: code },
    include: {
      room: { select: { id: true, houseId: true, house: { select: { ownerId: true } } } },
    },
  })

  if (!post || !post.room) {
    throw new PostServiceError(404, 'REFERRAL_CODE_NOT_FOUND', 'Không tìm thấy bài đăng hợp lệ với mã giới thiệu này')
  }

  const seekerName = sanitizePlainText(String(input.seekerName || ''))
  const seekerContact = sanitizePlainText(String(input.seekerContact || ''))
  if (seekerName.length < 2 || seekerContact.length < 5) {
    throw new PostServiceError(400, 'INVALID_LEAD_INFO', 'Vui lòng nhập họ tên và thông tin liên hệ hợp lệ')
  }

  const lead = await prisma.referralLead.create({
    data: {
      referralCode: code,
      postId: post.id,
      roomId: post.room.id,
      houseId: post.room.houseId,
      landlordId: post.room.house.ownerId,
      ctvId: post.authorId,
      seekerId: seekerId ?? null,
      seekerName,
      seekerContact,
      note: input.note ? sanitizePlainText(input.note).slice(0, 500) : null,
      status: 'NEW',
      commissionStatus: 'UNPAID', // US-100 AC: never auto-confirmed as PAID
    },
  })

  return lead
}

/**
 * US-100: List referral history for landlord (their houses) or CTV (their own leads).
 */
export async function listReferralLeads(actor: PostActor) {
  const isAdmin = actor.roles.includes('ADMIN')
  const where: Prisma.ReferralLeadWhereInput = isAdmin
    ? {}
    : {
        OR: [{ landlordId: actor.id }, { ctvId: actor.id }],
      }

  const leads = await prisma.referralLead.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      post: {
        select: {
          id: true,
          title: true,
          author: { select: { id: true, fullName: true } },
          room: {
            select: {
              roomNumber: true,
              house: { select: { name: true } },
            },
          },
        },
      },
    },
  })

  return leads.map((l) => ({
    id: l.id,
    referralCode: l.referralCode,
    postId: l.postId,
    postTitle: l.post.title,
    roomId: l.roomId,
    roomNumber: l.post.room?.roomNumber ?? null,
    houseName: l.post.room?.house.name ?? null,
    ctvId: l.ctvId,
    ctvName: l.post.author.fullName,
    landlordId: l.landlordId,
    seekerName: l.seekerName,
    seekerContact: l.seekerContact,
    note: l.note,
    status: l.status,
    commissionAmount: l.commissionAmount !== null ? Number(l.commissionAmount) : null,
    commissionStatus: l.commissionStatus,
    commissionConfirmedAt: l.commissionConfirmedAt,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
  }))
}

/**
 * US-100: Landlord updates lead progress. Commission is NEVER auto-marked PAID on status change;
 * explicit `commissionStatus` requires separate landlord confirmation.
 */
export async function updateReferralLead(
  actor: PostActor,
  leadId: number,
  input: {
    status?: string
    commissionAmount?: number | string | null
    commissionStatus?: string
  }
) {
  const existing = await prisma.referralLead.findUnique({ where: { id: leadId } })
  if (!existing) {
    throw new PostServiceError(404, 'LEAD_NOT_FOUND', 'Không tìm thấy lịch sử giới thiệu')
  }
  if (existing.landlordId !== actor.id && !actor.roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ chủ trọ mới được cập nhật trạng thái giới thiệu')
  }

  const data: Prisma.ReferralLeadUpdateInput = {}
  if (input.status !== undefined) {
    const st = String(input.status).toUpperCase()
    if (!LEAD_STATUSES.includes(st as (typeof LEAD_STATUSES)[number])) {
      throw new PostServiceError(400, 'INVALID_LEAD_STATUS', 'Trạng thái lead không hợp lệ')
    }
    data.status = st
  }
  if (input.commissionAmount !== undefined && input.commissionAmount !== null && input.commissionAmount !== '') {
    const amt = Number(input.commissionAmount)
    if (!Number.isFinite(amt) || amt < 0) {
      throw new PostServiceError(400, 'INVALID_COMMISSION', 'Số tiền hoa hồng phải không âm')
    }
    data.commissionAmount = new Prisma.Decimal(amt.toFixed(2))
  }
  if (input.commissionStatus !== undefined) {
    const cs = String(input.commissionStatus).toUpperCase()
    if (!COMMISSION_STATUSES.includes(cs as (typeof COMMISSION_STATUSES)[number])) {
      throw new PostServiceError(400, 'INVALID_COMMISSION_STATUS', 'Trạng thái hoa hồng không hợp lệ')
    }
    data.commissionStatus = cs
    if (cs === 'PAID') {
      data.commissionConfirmedAt = new Date()
    }
  }

  return prisma.referralLead.update({ where: { id: leadId }, data })
}
