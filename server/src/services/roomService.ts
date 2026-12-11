import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'

export class RoomError extends Error {
  constructor(public status: 404 | 409, public code: string, message: string) {
    super(message)
  }
}

const roomFields = {
  id: true, roomNumber: true, monthlyRent: true, area: true, capacity: true,
  status: true, isHidden: true, description: true,
  _count: { select: { photos: true } },
} satisfies Prisma.RoomSelect

type RoomDetails = {
  description: string | null
  monthlyRent: number
  area?: number | null
  capacity: number | null
}

export function ownedRoom(houseId: number, ownerId: number) {
  return { houseId, house: { ownerId }, status: { not: 'DELETED' } }
}

export async function listOwnerRooms(houseId: number, ownerId: number) {
  const house = await prisma.house.findFirst({
    where: { id: houseId, ownerId },
    select: {
      id: true, name: true,
      rooms: { where: { status: { not: 'DELETED' } }, select: roomFields, orderBy: [{ roomNumber: 'asc' }, { id: 'asc' }] },
    },
  })
  if (!house) throw new RoomError(404, 'HOUSE_NOT_FOUND', 'Không tìm thấy khu trọ')

  return {
    ...house,
    rooms: house.rooms.map((room) => {
      const missingListingFields: Array<'monthlyRent' | 'area' | 'photos'> = []
      if (room.monthlyRent <= 0) missingListingFields.push('monthlyRent')
      if (room.area === null || room.area <= 0) missingListingFields.push('area')
      if (room._count.photos === 0) missingListingFields.push('photos')
      return { ...room, missingListingFields }
    }),
  }
}

export async function createOwnerRoom(
  houseId: number, ownerId: number, input: { roomNumber: string; monthlyRent: number; area: number },
) {
  const house = await prisma.house.findFirst({ where: { id: houseId, ownerId }, select: { id: true } })
  if (!house) throw new RoomError(404, 'HOUSE_NOT_FOUND', 'Không tìm thấy khu trọ')

  try {
    return await prisma.room.create({ data: { ...input, houseId: house.id }, select: roomFields })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new RoomError(409, 'ROOM_NUMBER_EXISTS', 'Số phòng đã tồn tại trong khu trọ này')
    }
    throw error
  }
}

export async function editOwnerRoom(houseId: number, ownerId: number, id: number, input: RoomDetails) {
  const existing = await prisma.room.findFirst({
    where: { id, ...ownedRoom(houseId, ownerId) },
    select: { id: true, monthlyRent: true, area: true },
  })
  if (!existing) throw new RoomError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng')

  await prisma.room.update({ where: { id }, data: input })

  // US-095: Flag linked PUBLISHED listings as needs_update when price or area changes, without overwriting author edits
  const priceChanged = existing.monthlyRent !== input.monthlyRent
  const areaChanged = input.area !== undefined && existing.area !== input.area
  if (priceChanged || areaChanged) {
    const reasons: string[] = []
    if (priceChanged) {
      reasons.push(`Giá thuê phòng đã đổi từ ${existing.monthlyRent.toLocaleString('vi-VN')} đ sang ${input.monthlyRent.toLocaleString('vi-VN')} đ`)
    }
    if (areaChanged) {
      reasons.push(`Diện tích phòng đã đổi từ ${existing.area ?? 0} m² sang ${input.area ?? 0} m²`)
    }
    await prisma.post.updateMany({
      where: { roomId: id, status: 'PUBLISHED' },
      data: {
        needsUpdate: true,
        needsUpdateReason: reasons.join('; '),
      },
    })
  }
}

export async function setRoomVisibility(houseId: number, ownerId: number, id: number, isHidden: boolean) {
  const result = await prisma.room.updateMany({ where: { id, ...ownedRoom(houseId, ownerId) }, data: { isHidden } })
  if (!result.count) throw new RoomError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng')
}

export async function getOwnerRoomHistory(houseId: number, ownerId: number, id: number) {
  const room = await prisma.room.findFirst({
    where: { id, ...ownedRoom(houseId, ownerId) },
    select: { contracts: {
      select: { id: true, startDate: true, endDate: true, monthlyRent: true, status: true },
      orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
    } },
  })
  if (!room) throw new RoomError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng')
  return room.contracts
}

export async function setRoomMaintenance(houseId: number, ownerId: number, id: number, maintenance: boolean) {
  try {
    await prisma.$transaction(async (tx) => {
      const room = await tx.room.findFirst({ where: { id, ...ownedRoom(houseId, ownerId) }, select: { status: true } })
      if (!room) throw new RoomError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng')
      if (!['AVAILABLE', 'MAINTENANCE'].includes(room.status)) {
        throw new RoomError(409, 'ROOM_UNAVAILABLE', 'Cần xử lý tình trạng đang thuê của phòng trước')
      }
      const now = new Date()
      const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
      if (maintenance && await tx.contract.findFirst({
        where: {
          roomId: id, status: 'ACTIVE', startDate: { lte: now },
          OR: [{ endDate: null }, { endDate: { gte: today } }],
        },
        select: { id: true },
      })) {
        throw new RoomError(409, 'ACTIVE_CONTRACT', 'Cần xử lý hợp đồng đang hiệu lực trước khi đưa phòng vào bảo trì')
      }
      await tx.room.update({ where: { id }, data: { status: maintenance ? 'MAINTENANCE' : 'AVAILABLE' } })
      if (maintenance) {
        await tx.post.updateMany({
          where: { roomId: id, status: 'PUBLISHED' },
          data: { status: 'HIDDEN' },
        })
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new RoomError(409, 'ROOM_CHANGED', 'Trạng thái phòng vừa thay đổi. Vui lòng tải lại và thử lại.')
    }
    throw error
  }
}
