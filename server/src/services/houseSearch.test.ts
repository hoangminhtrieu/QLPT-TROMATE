import { beforeEach, describe, expect, it, vi } from 'vitest'
import { searchOwnedHouses } from './houseService.js'

const { count, findMany, transaction } = vi.hoisted(() => ({
  count: vi.fn(),
  findMany: vi.fn(),
  transaction: vi.fn(),
}))

vi.mock('../index.js', () => ({ prisma: { $transaction: transaction } }))

describe('US-024 owner house search', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    transaction.mockImplementation((run) => run({ house: { count, findMany } }))
    findMany.mockResolvedValue([])
  })

  it('uses the same ownership and filters when counting and fetching a page', async () => {
    count.mockResolvedValue(24)
    await expect(searchOwnedHouses(7, { name: 'Nam_100%', status: 'INACTIVE', page: 2, pageSize: 10 }))
      .resolves.toMatchObject({ pagination: { page: 2, pageSize: 10, totalCount: 24, totalPages: 3 } })

    const where = { ownerId: 7, name: { contains: 'Nam\\_100\\%' }, status: 'INACTIVE' }
    expect(count).toHaveBeenCalledWith({ where })
    expect(findMany).toHaveBeenCalledWith({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: 10,
      take: 10,
    })
  })

  it('returns the last available page when filters or mutations reduce the result set', async () => {
    count.mockResolvedValue(11)
    await expect(searchOwnedHouses(7, { page: 4, pageSize: 10 }))
      .resolves.toMatchObject({ pagination: { page: 2, totalCount: 11, totalPages: 2 } })
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10 }))
  })

  it('returns empty results without querying rows if the owner has no matches', async () => {
    count.mockResolvedValue(0)
    await expect(searchOwnedHouses(7, { page: 9, pageSize: 10 })).resolves.toEqual({
      houses: [],
      pagination: { page: 1, pageSize: 10, totalCount: 0, totalPages: 0 },
    })
    expect(findMany).not.toHaveBeenCalled()
  })
})
