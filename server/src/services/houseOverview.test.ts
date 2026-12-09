import { describe, expect, it, vi } from 'vitest'
import { summarizeHouseRooms } from './houseOverview.js'

vi.mock('../index.js', () => ({ prisma: {} }))

describe('US-030 room overview', () => {
  it('reports exact counts for each room status and each house, including empty houses', () => {
    const houses = [{ id: 1, name: 'A', status: 'ACTIVE' }, { id: 2, name: 'B', status: 'INACTIVE' }]
    const result = summarizeHouseRooms(houses, [
      { houseId: 1, status: 'AVAILABLE', count: 2 },
      { houseId: 1, status: 'OCCUPIED', count: 3 },
      { houseId: 1, status: 'MAINTENANCE', count: 1 },
      { houseId: 1, status: 'OTHER', count: 1 },
      { houseId: 1, status: 'DELETED', count: 9 },
      { houseId: 3, status: 'AVAILABLE', count: 99 },
    ])

    expect(result.totals).toEqual({ total: 7, available: 2, occupied: 3, maintenance: 1, other: 1 })
    expect(result.houses[0]).toEqual({ ...houses[0], rooms: result.totals })
    expect(result.houses[1]).toEqual({
      ...houses[1], rooms: { total: 0, available: 0, occupied: 0, maintenance: 0, other: 0 },
    })
  })

  it('returns zero totals for a landlord without houses', () => {
    expect(summarizeHouseRooms([], [])).toEqual({
      houses: [], totals: { total: 0, available: 0, occupied: 0, maintenance: 0, other: 0 },
    })
  })
})
