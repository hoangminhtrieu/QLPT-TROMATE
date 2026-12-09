import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deactivateOwnedHouse, searchHouses } from './houseService.js'

const { updateMany, findUnique, findMany, count, transaction } = vi.hoisted(() => ({
  updateMany: vi.fn(),
  findUnique: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  transaction: vi.fn(),
}))

vi.mock('../index.js', () => ({
  prisma: { house: { updateMany, findUnique, findMany, count }, $transaction: transaction },
}))

describe('US-023 house deactivation', () => {
  beforeEach(() => vi.resetAllMocks())

  it('changes only the status of an active house owned by the requester', async () => {
    updateMany.mockResolvedValue({ count: 1 })

    await expect(deactivateOwnedHouse(7, 3)).resolves.toBe('deactivated')
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 7, ownerId: 3, status: 'ACTIVE' },
      data: { status: 'INACTIVE' },
    })
    expect(findUnique).not.toHaveBeenCalled()
  })

  it.each([
    [{ id: 7 }, 'already-inactive'],
    [null, 'not-found'],
  ])('scopes the lookup after a no-op (%s)', async (record, expected) => {
    updateMany.mockResolvedValue({ count: 0 })
    findUnique.mockResolvedValue(record)

    await expect(deactivateOwnedHouse(7, 3)).resolves.toBe(expected)
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 7, ownerId: 3 },
      select: { id: true },
    })
  })

  it('enforces active status for both search results and pagination counts', async () => {
    transaction.mockResolvedValue([[], 0])
    await expect(searchHouses({ name: 'Bình An', status: 'INACTIVE' }))
      .resolves.toEqual({ houses: [], totalCount: 0 })
    const where = { status: 'ACTIVE', name: { contains: 'Bình An' }, AND: { status: 'INACTIVE' } }
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(count).toHaveBeenCalledWith({ where })
  })
})
