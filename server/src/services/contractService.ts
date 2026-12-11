import { ContractDepositKind, Prisma } from '@prisma/client'
import { prisma } from '../index.js'

export class ContractError extends Error {
  constructor(public status: 400 | 404 | 409, public code: string, message: string) {
    super(message)
  }
}

const roomInfo = { select: { roomNumber: true, house: { select: { name: true } } } } satisfies Prisma.RoomDefaultArgs
const terms = {
  id: true, roomId: true, startDate: true, endDate: true, monthlyRent: true, deposit: true,
  status: true, endedOn: true, endReason: true, room: roomInfo,
} satisfies Prisma.ContractSelect
export const ownerScope = (landlordId: number) => ({ landlordId, room: { house: { ownerId: landlordId } } })
export const tenantScope = (tenantId: number) => ({ OR: [{ tenantId }, { occupants: { some: { tenantId } } }] })
const notFound = () => new ContractError(404, 'CONTRACT_NOT_FOUND', 'Không tìm thấy hợp đồng')
const dayMs = 86_400_000
const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' })
const today = () => new Date(localDate.format(new Date()))
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * dayMs)
const dateOnly = (date: Date) => new Date(date.toISOString().slice(0, 10))

export async function listOwnerContracts(landlordId: number) {
  const [contracts, rooms] = await Promise.all([
    prisma.contract.findMany({
      where: ownerScope(landlordId),
      select: {
        ...terms, tenantId: true, handoverId: true,
        occupants: { select: { tenantId: true } },
        renewals: { orderBy: { id: 'desc' } },
        depositEntries: { orderBy: [{ occurredOn: 'desc' }, { id: 'desc' }] },
      },
      orderBy: { id: 'desc' },
    }),
    prisma.room.findMany({
      where: { house: { ownerId: landlordId, status: 'ACTIVE' }, status: { not: 'DELETED' } },
      select: { id: true, ...roomInfo.select },
      orderBy: [{ houseId: 'asc' }, { roomNumber: 'asc' }],
    }),
  ])
  const ids = contracts.flatMap(({ tenantId, occupants }) => [tenantId, ...occupants.map((person) => person.tenantId)])
    .filter((id): id is number => id !== null)
  const users = ids.length ? await prisma.user.findMany({
    where: { id: { in: [...new Set(ids)] } }, select: { id: true, fullName: true },
  }) : []
  const names = new Map(users.map(({ id, fullName }) => [id, fullName]))
  return { rooms, contracts: contracts.map(({ occupants, ...contract }) => ({
    ...contract, tenantName: contract.tenantId === null ? null : names.get(contract.tenantId) ?? null,
    occupants: occupants.map(({ tenantId }) => ({ tenantId, fullName: names.get(tenantId) ?? null })),
  })) }
}

export function listTenantContracts(tenantId: number) {
  return prisma.contract.findMany({ where: tenantScope(tenantId), select: terms, orderBy: { id: 'desc' } })
}

async function tenantByEmail(db: Prisma.TransactionClient, email: string) {
  const user = await db.user.findUnique({ where: { email }, select: { id: true, status: true, roles: true } })
  if (!user || user.status !== 'ACTIVE' || !user.roles.split(',').map((role) => role.trim()).includes('TENANT')) {
    throw new ContractError(400, 'INVALID_TENANT', 'Email phải thuộc tài khoản khách thuê đang hoạt động')
  }
  return user.id
}

export async function startDraft(landlordId: number, input: {
  roomId: number; tenantEmail: string; startDate: Date; endDate: Date; monthlyRent: number; deposit: number
}) {
  const { tenantEmail, ...details } = input
  return prisma.$transaction(async (tx) => {
    const room = await tx.room.findFirst({
      where: { id: details.roomId, house: { ownerId: landlordId, status: 'ACTIVE' }, status: { not: 'DELETED' } },
      select: { id: true },
    })
    if (!room) throw new ContractError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng đang quản lý')
    const tenantId = await tenantByEmail(tx, tenantEmail)
    return tx.contract.create({ data: { ...details, tenantId, landlordId }, select: terms })
  })
}

type ContractAction<T> = (tx: Prisma.TransactionClient, contract: Prisma.ContractGetPayload<{
  include: { room: { include: { house: true } } }
}>) => Promise<T>

export function withOwnerContract<T>(landlordId: number, id: number, action: ContractAction<T>) {
  return withContractLock({ id, ...ownerScope(landlordId) }, action)
}

export async function withContractLock<T>(where: Prisma.ContractWhereInput, action: ContractAction<T>) {
  try {
    return await prisma.$transaction(async (tx) => {
      const owned = await tx.contract.findFirst({ where, select: { roomId: true } })
      if (!owned) throw notFound()
      await tx.$queryRaw`SELECT id FROM room WHERE id = ${owned.roomId} FOR UPDATE`
      const contract = await tx.contract.findFirst({ where, include: { room: { include: { house: true } } } })
      if (!contract) throw notFound()
      return action(tx, contract)
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new ContractError(409, 'CONTRACT_CHANGED', 'Dữ liệu phòng vừa thay đổi. Vui lòng tải lại và thử lại.')
    }
    throw error
  }
}

export function addOccupant(landlordId: number, id: number, email: string) {
  return withOwnerContract(landlordId, id, async (tx, contract) => {
    if (!['DRAFT', 'ACTIVE'].includes(contract.status)) throw new ContractError(409, 'CONTRACT_ENDED', 'Hợp đồng đã kết thúc')
    const tenantId = await tenantByEmail(tx, email)
    const key = { contractId: id, tenantId }
    if (tenantId === contract.tenantId || await tx.contractOccupant.findUnique({ where: { contractId_tenantId: key } })) {
      throw new ContractError(409, 'DUPLICATE_OCCUPANT', 'Người thuê đã tham gia hợp đồng này')
    }
    await tx.contractOccupant.create({ data: key })
  })
}

function overlapWhere(roomId: number, startDate: Date, endDate: Date, id: number): Prisma.ContractWhereInput {
  return {
    id: { not: id }, roomId, status: 'ACTIVE', startDate: { lt: addDays(endDate, 1) },
    OR: [{ endDate: null }, { endDate: { gte: startDate } }],
  }
}

async function assertNonOverlapping(tx: Prisma.TransactionClient, roomId: number, startDate: Date, endDate: Date, id: number) {
  if (await tx.contract.findFirst({ where: overlapWhere(roomId, startDate, endDate, id), select: { id: true } })) {
    throw new ContractError(409, 'OVERLAPPING_CONTRACT', 'Phòng đã có hợp đồng hiệu lực chồng kỳ')
  }
}

export function activateContract(landlordId: number, id: number) {
  return withOwnerContract(landlordId, id, async (tx, contract) => {
    const now = today()
    if (contract.status !== 'DRAFT' || !contract.tenantId || !contract.endDate
      || dateOnly(contract.startDate) > now || dateOnly(contract.endDate) < now) {
      throw new ContractError(409, 'NOT_ACTIVATABLE', 'Chỉ kích hoạt hợp đồng nháp đủ dữ liệu trong kỳ thuê đã bắt đầu')
    }
    const tenant = await tx.user.findUnique({ where: { id: contract.tenantId }, select: { email: true } })
    if (!tenant) throw new ContractError(409, 'INVALID_TENANT', 'Người thuê chính không còn khả dụng')
    await tenantByEmail(tx, tenant.email)
    await assertNonOverlapping(tx, contract.roomId, dateOnly(contract.startDate), dateOnly(contract.endDate), id)
    if (contract.room.status !== 'AVAILABLE' || contract.room.house.status !== 'ACTIVE') {
      throw new ContractError(409, 'ROOM_NOT_AVAILABLE', 'Phòng hoặc khu trọ chưa sẵn sàng cho thuê')
    }
    await tx.contract.update({ where: { id }, data: { status: 'ACTIVE' } })
    await tx.room.update({ where: { id: contract.roomId }, data: { status: 'OCCUPIED' } })
    // US-094 & US-127: Synchronize all linked FOR_RENT listings (primary roomId or ListingRoomLink)
    const linkedPostWhere: Prisma.PostWhereInput = {
      type: 'FOR_RENT',
      OR: [{ roomId: contract.roomId }, { roomLinks: { some: { roomId: contract.roomId } } }],
    }
    const publishedLinked = await tx.post.findMany({
      where: { ...linkedPostWhere, status: 'PUBLISHED' },
      select: { id: true, authorId: true, title: true },
    })
    if (publishedLinked.length > 0) {
      await tx.post.updateMany({
        where: { id: { in: publishedLinked.map((p) => p.id) } },
        data: { status: 'RENTED', needsUpdate: false, needsUpdateReason: null },
      })
      await tx.auditLog.create({
        data: {
          userId: landlordId,
          action: 'POST_AUTO_RENTED',
          resource: 'post',
          resourceId: contract.roomId,
          changes: JSON.stringify({
            contractId: id,
            roomId: contract.roomId,
            updatedPostIds: publishedLinked.map((p) => p.id),
          }),
        },
      })
      const ctvAuthorIds = [...new Set(publishedLinked.map((p) => p.authorId).filter((aid) => aid !== landlordId))]
      if (ctvAuthorIds.length > 0) {
        await tx.notification.createMany({
          data: ctvAuthorIds.map((authorId) => ({
            userId: authorId,
            type: 'CONTRACT_POST_SYNC',
            title: `Phòng ${contract.room.roomNumber} đã ký hợp đồng thuê`,
            body: `Bài đăng liên kết phòng ${contract.room.roomNumber} (${contract.room.house.name}) đã tự động chuyển sang trạng thái Đã cho thuê.`,
            linkUrl: '/marketplace',
          })),
        })
      }
    }
    await tx.post.updateMany({
      where: { ...linkedPostWhere, status: 'DRAFT' },
      data: {
        needsUpdate: true,
        needsUpdateReason: 'Phòng vừa kích hoạt hợp đồng thuê đang hiệu lực — không thể xuất bản khi hợp đồng còn hiệu lực',
      },
    })
  })
}

export function renewContract(landlordId: number, id: number, endDate: Date) {
  return withOwnerContract(landlordId, id, async (tx, contract) => {
    if (contract.status !== 'ACTIVE' || !contract.endDate || endDate <= dateOnly(contract.endDate)) {
      throw new ContractError(409, 'INVALID_RENEWAL', 'Ngày gia hạn phải sau ngày kết thúc hiện tại của hợp đồng đang hiệu lực')
    }
    const previousStart = dateOnly(contract.startDate)
    const previousEnd = dateOnly(contract.endDate)
    await assertNonOverlapping(tx, contract.roomId, previousStart, endDate, id)
    await tx.contractRenewal.create({ data: { contractId: id, previousStart, previousEnd, renewedUntil: endDate } })
    await tx.contract.update({ where: { id }, data: { endDate } })
  })
}

export function endContract(landlordId: number, id: number, endedOn: Date, reason: string, confirmedBy: string) {
  return withOwnerContract(landlordId, id, async (tx, contract) => {
    const now = today()
    if (contract.status !== 'ACTIVE' || endedOn < dateOnly(contract.startDate)
      || endedOn > now || (contract.endDate && endedOn > dateOnly(contract.endDate))) {
      throw new ContractError(409, 'INVALID_END', 'Ngày trả phòng phải nằm trong kỳ thuê và không sau hôm nay')
    }
    const handover = await tx.roomHandover.create({ data: {
      roomId: contract.roomId, handoverOn: endedOn, confirmedBy,
      inventory: contract.room.inventory ?? { amenities: [], assets: [] },
    } })
    await tx.contract.update({ where: { id }, data: { status: 'ENDED', endedOn, endReason: reason, handoverId: handover.id } })
    const anotherActive = await tx.contract.findFirst({ where: overlapWhere(contract.roomId, now, now, id), select: { id: true } })
    if (contract.room.status === 'OCCUPIED' && !anotherActive) {
      await tx.room.update({ where: { id: contract.roomId }, data: { status: 'AVAILABLE' } })
      // US-127: Flag linked RENTED listings as ready for landlord preview & reopen (respecting US-096 confirmPreview)
      const rentedPosts = await tx.post.findMany({
        where: {
          type: 'FOR_RENT',
          status: 'RENTED',
          OR: [{ roomId: contract.roomId }, { roomLinks: { some: { roomId: contract.roomId } } }],
        },
        select: { id: true },
      })
      if (rentedPosts.length > 0) {
        await tx.post.updateMany({
          where: { id: { in: rentedPosts.map((p) => p.id) } },
          data: {
            needsUpdate: true,
            needsUpdateReason: 'Hợp đồng thuê đã kết thúc — phòng đã trống, sẵn sàng xem trước để mở lại tin đăng',
          },
        })
        await tx.auditLog.create({
          data: {
            userId: landlordId,
            action: 'POST_VACANCY_READY_AFTER_CONTRACT_END',
            resource: 'post',
            resourceId: contract.roomId,
            changes: JSON.stringify({
              contractId: id,
              roomId: contract.roomId,
              flaggedPostIds: rentedPosts.map((p) => p.id),
            }),
          },
        })
        await tx.notification.create({
          data: {
            userId: landlordId,
            type: 'CONTRACT_POST_SYNC',
            title: `Phòng ${contract.room.roomNumber} đã trống trở lại`,
            body: `Hợp đồng #${id} đã kết thúc. Bạn có thể kiểm tra lại giá/ảnh và mở lại tin đăng cho phòng ${contract.room.roomNumber}.`,
            linkUrl: '/marketplace',
          },
        })
      }
    }
  })
}

export function recordDepositEntry(landlordId: number, id: number, entry: {
  kind: ContractDepositKind; amount: number; occurredOn: Date; voucher: string; confirmedBy: string
}) {
  return withOwnerContract(landlordId, id, async (tx) => {
    const key = { contractId: id, kind: entry.kind, voucher: entry.voucher }
    if (await tx.contractDepositEntry.findUnique({ where: { contractId_kind_voucher: key } })) {
      throw new ContractError(409, 'DUPLICATE_VOUCHER', 'Số chứng từ đã được ghi nhận cho loại giao dịch này')
    }
    if (entry.kind === 'REFUND') {
      const history = await tx.contractDepositEntry.groupBy({ by: ['kind'], where: { contractId: id }, _sum: { amount: true } })
      const amount = (kind: ContractDepositKind) => history.find((row) => row.kind === kind)?._sum.amount ?? new Prisma.Decimal(0)
      if (amount('RECEIPT').minus(amount('REFUND')).lessThan(entry.amount)) {
        throw new ContractError(409, 'EXCESS_REFUND', 'Tiền hoàn vượt số tiền thực thu còn lại')
      }
    }
    await tx.contractDepositEntry.create({ data: { contractId: id, ...entry } })
  })
}

export async function listContractAlerts(landlordId: number) {
  const settings = await prisma.contractAlertSetting.findUnique({ where: { landlordId } })
  const days = settings?.days ?? 30
  const now = today()
  const contracts = await prisma.contract.findMany({
    where: { ...ownerScope(landlordId), status: 'ACTIVE', endDate: { gte: now, lt: addDays(now, days + 1) } },
    select: { id: true, room: roomInfo, endDate: true, dismissedAlerts: { select: { endDate: true } } },
    orderBy: [{ endDate: 'asc' }, { id: 'asc' }],
  })
  const alerts = contracts.flatMap(({ endDate, dismissedAlerts, ...contract }) => {
    if (!endDate || dismissedAlerts.some((dismissal) => dismissal.endDate.getTime() === dateOnly(endDate).getTime())) return []
    return [{ ...contract, endDate, daysRemaining: Math.round((dateOnly(endDate).getTime() - now.getTime()) / dayMs) }]
  })
  return { days, alerts }
}

export async function saveAlertThreshold(landlordId: number, days: number) {
  await prisma.contractAlertSetting.upsert({ where: { landlordId }, create: { landlordId, days }, update: { days } })
}

export function dismissContractAlert(landlordId: number, id: number, endDate: Date) {
  return withOwnerContract(landlordId, id, async (tx, contract) => {
    if (contract.status !== 'ACTIVE' || !contract.endDate || dateOnly(contract.endDate).getTime() !== endDate.getTime()) {
      throw new ContractError(409, 'ALERT_CHANGED', 'Kỳ hợp đồng đã thay đổi. Vui lòng tải lại cảnh báo.')
    }
    const key = { contractId: id, endDate }
    await tx.contractAlertDismissal.upsert({ where: { contractId_endDate: key }, create: key, update: {} })
  })
}
