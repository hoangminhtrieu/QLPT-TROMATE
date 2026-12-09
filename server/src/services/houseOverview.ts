import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'

type Counts = { total: number; available: number; occupied: number; maintenance: number; other: number }
type RoomGroup = { houseId: number; status: string; count: number }
const zeroCounts = (): Counts => ({ total: 0, available: 0, occupied: 0, maintenance: 0, other: 0 })

export function summarizeHouseRooms(
  houses: { id: number; name: string; status: string }[],
  groups: RoomGroup[],
) {
  const totals = zeroCounts()
  const countsByHouse = new Map(houses.map(({ id }) => [id, zeroCounts()]))
  for (const group of groups) {
    const house = countsByHouse.get(group.houseId)
    if (!house || group.status === 'DELETED') continue
    const bucket = group.status === 'AVAILABLE' ? 'available'
      : group.status === 'OCCUPIED' ? 'occupied'
        : group.status === 'MAINTENANCE' ? 'maintenance' : 'other'
    house[bucket] += group.count
    house.total += group.count
    totals[bucket] += group.count
    totals.total += group.count
  }
  return { totals, houses: houses.map((house) => ({ ...house, rooms: countsByHouse.get(house.id)! })) }
}

export async function getHouseOverview(ownerId: number) {
  const housesQuery = prisma.house.findMany({
    where: { ownerId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true, name: true, status: true },
  })
  const roomsQuery = prisma.room.groupBy({
    by: ['houseId', 'status'],
    where: { house: { ownerId }, status: { not: 'DELETED' } },
    _count: { _all: true },
  })
  const [houses, groups] = await prisma.$transaction(
    [housesQuery, roomsQuery], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  )

  return summarizeHouseRooms(houses, groups.map(({ houseId, status, _count }) => ({
    houseId, status, count: _count._all,
  })))
}
