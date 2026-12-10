import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'
import { ownedRoom, RoomError } from './roomService.js'

export const maxRoomPhotos = 12
export const maxPhotoBytes = 2 * 1024 * 1024
const photoFields = { id: true, position: true } satisfies Prisma.RoomPhotoSelect
const emptyInventory = { amenities: [], assets: [] }
type RoomScope = { id: number; houseId: number; ownerId: number }
type Inventory = { amenities: string[]; assets: { name: string; quantity: number }[] }

function roomWhere(scope: RoomScope) {
  return { id: scope.id, ...ownedRoom(scope.houseId, scope.ownerId) }
}

function missingRoom(): never {
  throw new RoomError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng')
}

function missingPhoto(): never {
  throw new RoomError(404, 'PHOTO_NOT_FOUND', 'Không tìm thấy ảnh')
}

async function writeAssets<T>(action: (tx: Prisma.TransactionClient) => Promise<T>) {
  try {
    return await prisma.$transaction(action, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new RoomError(409, 'ROOM_ASSETS_CHANGED', 'Dữ liệu phòng vừa thay đổi. Vui lòng tải lại và thử lại.')
    }
    throw error
  }
}

export async function listRoomPhotos(scope: RoomScope) {
  const room = await prisma.room.findFirst({
    where: roomWhere(scope),
    select: { photos: { select: photoFields, orderBy: [{ position: 'asc' }, { id: 'asc' }] } },
  })
  return room?.photos ?? missingRoom()
}

export function photoContentType(data: Buffer) {
  const pngHeader = '89504e470d0a1a0a'
  if (data.length >= 33 && data.subarray(0, 8).toString('hex') === pngHeader && data.toString('ascii', 12, 16) === 'IHDR') return 'image/png'
  if (data.length >= 5 && data.subarray(0, 3).toString('hex') === 'ffd8ff' && data.subarray(-2).toString('hex') === 'ffd9') return 'image/jpeg'
  if (data.length >= 20 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP'
    && ['VP8 ', 'VP8L', 'VP8X'].includes(data.toString('ascii', 12, 16))
    && data.readUInt32LE(4) === data.length - 8) return 'image/webp'
  return null
}

export function addRoomPhoto(scope: RoomScope, bytes: Buffer, contentType: string) {
  return writeAssets(async (tx) => {
    const room = await tx.room.findFirst({
      where: roomWhere(scope),
      select: { photos: { select: photoFields, orderBy: { position: 'desc' } } },
    })
    if (!room) return missingRoom()
    if (room.photos.length >= maxRoomPhotos) {
      throw new RoomError(409, 'PHOTO_LIMIT', `Mỗi phòng lưu tối đa ${maxRoomPhotos} ảnh`)
    }
    const created = await tx.roomPhoto.create({
      data: { roomId: scope.id, content: bytes, contentType, position: (room.photos[0]?.position ?? 0) + 1 },
      select: photoFields,
    })
    // US-095: Flag linked PUBLISHED listings when room photos change, without overwriting author edits
    await tx.post.updateMany({
      where: { roomId: scope.id, status: 'PUBLISHED' },
      data: { needsUpdate: true, needsUpdateReason: 'Ảnh phòng vừa được thêm mới' },
    })
    return created
  })
}

export async function getRoomPhoto(scope: RoomScope, id: number) {
  return await prisma.roomPhoto.findFirst({
    where: { id, room: roomWhere(scope) },
    select: { content: true, contentType: true },
  }) ?? missingPhoto()
}

export async function deleteRoomPhoto(scope: RoomScope, id: number) {
  const result = await prisma.roomPhoto.deleteMany({ where: { id, room: roomWhere(scope) } })
  if (!result.count) missingPhoto()
  await prisma.post.updateMany({
    where: { roomId: scope.id, status: 'PUBLISHED' },
    data: { needsUpdate: true, needsUpdateReason: 'Ảnh phòng vừa bị xóa' },
  })
}

export function reorderRoomPhotos(scope: RoomScope, ids: number[]) {
  return writeAssets(async (tx) => {
    const room = await tx.room.findFirst({ where: roomWhere(scope), select: { photos: { select: { id: true } } } })
    if (!room) return missingRoom()
    const selected = new Set(ids)
    if (selected.size !== ids.length || room.photos.length !== ids.length || room.photos.some(({ id }) => !selected.has(id))) {
      throw new RoomError(409, 'PHOTO_ORDER_MISMATCH', 'Danh sách ảnh đã thay đổi. Vui lòng tải lại trước khi sắp xếp.')
    }
    for (const [index, id] of ids.entries()) {
      await tx.roomPhoto.update({ where: { id }, data: { position: index + 1 } })
    }
  })
}

export async function getRoomInventory(scope: RoomScope) {
  const room = await prisma.room.findFirst({
    where: roomWhere(scope),
    select: {
      inventory: true,
      handovers: { select: { id: true, handoverOn: true, confirmedBy: true, inventory: true }, orderBy: [{ handoverOn: 'desc' }, { id: 'desc' }] },
    },
  })
  if (!room) return missingRoom()
  return { inventory: room.inventory ?? emptyInventory, handovers: room.handovers }
}

export async function saveRoomInventory(scope: RoomScope, inventory: Inventory) {
  const result = await prisma.room.updateMany({ where: roomWhere(scope), data: { inventory } })
  if (!result.count) missingRoom()
}

export function createRoomHandover(scope: RoomScope, handoverOn: Date, confirmedBy: string) {
  return writeAssets(async (tx) => {
    const room = await tx.room.findFirst({ where: roomWhere(scope), select: { inventory: true } })
    if (!room) return missingRoom()
    return tx.roomHandover.create({ data: { roomId: scope.id, handoverOn, confirmedBy, inventory: room.inventory ?? emptyInventory } })
  })
}
