import { prisma } from '../index.js'
import { PostActor, PostServiceError, sanitizePlainText } from './postService.js'

export const ANNOUNCEMENT_PRIORITIES = ['NORMAL', 'IMPORTANT', 'URGENT'] as const
export type AnnouncementPriority = (typeof ANNOUNCEMENT_PRIORITIES)[number]

/**
 * Kiểm tra quyền sở hữu khu trọ của Chủ trọ (LANDLORD)
 */
async function assertHouseOwner(actor: PostActor, houseId: number) {
  const house = await prisma.house.findUnique({
    where: { id: houseId },
    select: { id: true, name: true, ownerId: true, isDemo: true },
  })
  if (!house || house.isDemo) {
    throw new PostServiceError(404, 'HOUSE_NOT_FOUND', 'Không tìm thấy khu trọ')
  }
  if (house.ownerId !== actor.id) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không phải chủ sở hữu của khu trọ này')
  }
  return house
}

/**
 * CHỨC NĂNG 2 (Nguyễn Gia Sinh): Chủ trọ tạo thông báo nội quy / lịch bảo trì cho khu trọ
 */
export async function createHouseAnnouncement(
  actor: PostActor,
  input: {
    houseId: number | string
    title: string
    content: string
    priority?: string
    isPinned?: boolean
  }
) {
  if (!actor.roles.includes('LANDLORD')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Chủ trọ mới được tạo thông báo khu trọ')
  }

  const houseId = Number(input.houseId)
  if (!Number.isInteger(houseId) || houseId <= 0) {
    throw new PostServiceError(400, 'INVALID_HOUSE_ID', 'Vui lòng chọn khu trọ hợp lệ')
  }

  await assertHouseOwner(actor, houseId)

  const title = sanitizePlainText(String(input.title || ''))
  if (title.length < 3 || title.length > 150) {
    throw new PostServiceError(400, 'INVALID_TITLE', 'Tiêu đề thông báo phải từ 3 đến 150 ký tự')
  }

  const content = sanitizePlainText(String(input.content || ''))
  if (content.length < 5 || content.length > 3000) {
    throw new PostServiceError(400, 'INVALID_CONTENT', 'Nội dung thông báo phải từ 5 đến 3000 ký tự')
  }

  const rawPriority = String(input.priority || 'NORMAL').trim().toUpperCase() as AnnouncementPriority
  const priority: AnnouncementPriority = ANNOUNCEMENT_PRIORITIES.includes(rawPriority) ? rawPriority : 'NORMAL'
  const isPinned = Boolean(input.isPinned)

  const created = await prisma.houseAnnouncement.create({
    data: {
      houseId,
      authorId: actor.id,
      title,
      content,
      priority,
      isPinned,
    },
    include: {
      house: { select: { id: true, name: true, address: true } },
      author: { select: { id: true, fullName: true } },
    },
  })

  return created
}

/**
 * Lấy danh sách thông báo khu trọ theo vai trò:
 * - LANDLORD: lấy thông báo thuộc các khu trọ do mình làm chủ (lọc được theo houseId & priority)
 * - TENANT: chỉ lấy thông báo của khu trọ mà khách thuê đang có hợp đồng ACTIVE
 */
export async function listHouseAnnouncements(
  actor: PostActor,
  query: { houseId?: number; priority?: string }
) {
  const priorityFilter =
    query.priority && ANNOUNCEMENT_PRIORITIES.includes(query.priority.toUpperCase() as AnnouncementPriority)
      ? query.priority.toUpperCase()
      : undefined

  let allowedHouseIds: number[] = []

  if (actor.roles.includes('LANDLORD')) {
    const ownedHouses = await prisma.house.findMany({
      where: { ownerId: actor.id, isDemo: false },
      select: { id: true },
    })
    allowedHouseIds = ownedHouses.map((h) => h.id)
  }

  if (actor.roles.includes('TENANT')) {
    const activeContracts = await prisma.contract.findMany({
      where: {
        status: 'ACTIVE',
        OR: [
          { tenantId: actor.id },
          { occupants: { some: { tenantId: actor.id } } },
        ],
      },
      select: { room: { select: { houseId: true } } },
    })
    for (const c of activeContracts) {
      if (!allowedHouseIds.includes(c.room.houseId)) {
        allowedHouseIds.push(c.room.houseId)
      }
    }
  }

  if (query.houseId) {
    if (!allowedHouseIds.includes(query.houseId)) {
      throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không có quyền xem thông báo của khu trọ này')
    }
    allowedHouseIds = [query.houseId]
  }

  if (allowedHouseIds.length === 0) {
    return []
  }

  const rows = await prisma.houseAnnouncement.findMany({
    where: {
      houseId: { in: allowedHouseIds },
      ...(priorityFilter ? { priority: priorityFilter } : {}),
    },
    // Thông báo được ghim (isPinned = true) luôn xếp lên đầu, sau đó mới nhất lên trước
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    include: {
      house: { select: { id: true, name: true, address: true } },
      author: { select: { id: true, fullName: true } },
    },
  })

  return rows
}

/**
 * Chủ trọ cập nhật thông báo (ví dụ: Ghim / Bỏ ghim hoặc sửa tiêu đề/nội dung/mức độ)
 */
export async function updateHouseAnnouncement(
  actor: PostActor,
  announcementId: number,
  input: {
    title?: string
    content?: string
    priority?: string
    isPinned?: boolean
  }
) {
  const existing = await prisma.houseAnnouncement.findUnique({
    where: { id: announcementId },
  })
  if (!existing) {
    throw new PostServiceError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Không tìm thấy thông báo')
  }

  await assertHouseOwner(actor, existing.houseId)

  const data: Record<string, unknown> = {}
  if (input.title !== undefined) {
    const t = sanitizePlainText(String(input.title))
    if (t.length < 3 || t.length > 150) {
      throw new PostServiceError(400, 'INVALID_TITLE', 'Tiêu đề thông báo phải từ 3 đến 150 ký tự')
    }
    data.title = t
  }
  if (input.content !== undefined) {
    const c = sanitizePlainText(String(input.content))
    if (c.length < 5 || c.length > 3000) {
      throw new PostServiceError(400, 'INVALID_CONTENT', 'Nội dung thông báo phải từ 5 đến 3000 ký tự')
    }
    data.content = c
  }
  if (input.priority !== undefined) {
    const p = String(input.priority).trim().toUpperCase() as AnnouncementPriority
    if (!ANNOUNCEMENT_PRIORITIES.includes(p)) {
      throw new PostServiceError(400, 'INVALID_PRIORITY', 'Mức độ ưu tiên không hợp lệ')
    }
    data.priority = p
  }
  if (input.isPinned !== undefined) {
    data.isPinned = Boolean(input.isPinned)
  }

  return prisma.houseAnnouncement.update({
    where: { id: announcementId },
    data,
    include: {
      house: { select: { id: true, name: true, address: true } },
      author: { select: { id: true, fullName: true } },
    },
  })
}

/**
 * Chủ trọ xóa thông báo của khu trọ mình quản lý
 */
export async function deleteHouseAnnouncement(actor: PostActor, announcementId: number) {
  const existing = await prisma.houseAnnouncement.findUnique({
    where: { id: announcementId },
  })
  if (!existing) {
    throw new PostServiceError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Không tìm thấy thông báo')
  }

  await assertHouseOwner(actor, existing.houseId)

  await prisma.houseAnnouncement.delete({
    where: { id: announcementId },
  })

  return { deletedId: announcementId }
}
