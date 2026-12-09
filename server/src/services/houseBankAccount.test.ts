import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getOwnedHouseBankAccount, saveOwnedHouseBankAccount, searchHouses } from './houseService.js'

const { findUnique, update, findMany, count, transaction } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  transaction: vi.fn(),
}))

vi.mock('../index.js', () => ({
  prisma: { house: { findUnique, update, findMany, count }, $transaction: transaction },
}))

describe('US-025 house bank account', () => {
  beforeEach(() => vi.resetAllMocks())

  const account = { bankCode: '970415', bankAccountNo: '000000000025' }
  const select = { bankCode: true, bankAccountNo: true }

  it('scopes reads and selects just the bank fields', async () => {
    findUnique.mockResolvedValue({ bankCode: null, bankAccountNo: account.bankAccountNo })

    await expect(getOwnedHouseBankAccount(4, 7))
      .resolves.toEqual({ bankCode: null, bankAccountNo: account.bankAccountNo })
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 4, ownerId: 7 }, select })
  })

  it('atomically scopes the two-field update and preserves leading zeros', async () => {
    update.mockResolvedValue(account)

    const input = { ...account, ownerId: 12, status: 'INACTIVE' }
    await expect(saveOwnedHouseBankAccount(4, 7, input)).resolves.toEqual(account)
    expect(update).toHaveBeenCalledWith({ where: { id: 4, ownerId: 7 }, data: account, select })
  })

  it('returns no record for a house outside the owner scope', async () => {
    update.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Not found', {
      code: 'P2025', clientVersion: Prisma.prismaVersion.client,
    }))

    await expect(saveOwnedHouseBankAccount(4, 7, account)).resolves.toBeNull()
  })

  it('masks account numbers in discovery results', async () => {
    transaction.mockResolvedValue([[{ id: 4, ...account }], 1])

    const result = await searchHouses({})
    expect(result.houses[0].bankAccountNo).toBe('****0025')
    expect(result.houses[0]).not.toHaveProperty('bankCode')
  })
})
