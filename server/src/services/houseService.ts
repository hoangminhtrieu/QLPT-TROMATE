import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'

export interface HouseInput {
  name: string
  address: string
  latitude?: number
  longitude?: number
  bankAccountNo?: string
}

export interface House {
  id: number
  name: string
  address: string
  latitude?: number
  longitude?: number
  ownerId: number
  bankAccountNo?: string
  status: string
  createdAt: Date
  updatedAt: Date
}

type HouseEdit = Pick<HouseInput, 'name' | 'address'> & {
  latitude?: number | null
  longitude?: number | null
}

type BankAccount = { bankCode: string; bankAccountNo: string }
const bankAccountFields = { bankCode: true, bankAccountNo: true } as const

export function getOwnedHouseBankAccount(id: number, ownerId: number) {
  return prisma.house.findUnique({ where: { id, ownerId }, select: bankAccountFields })
}

export async function saveOwnedHouseBankAccount(id: number, ownerId: number, account: BankAccount) {
  try {
    return await prisma.house.update({
      where: { id, ownerId },
      data: { bankCode: account.bankCode, bankAccountNo: account.bankAccountNo },
      select: bankAccountFields,
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') return null
    throw error
  }
}

/** Update only the house belonging to the authenticated owner. */
export async function updateOwnedHouse(id: number, ownerId: number, data: HouseEdit): Promise<House | null> {
  try {
    const house = await prisma.house.update({
      where: { id, ownerId },
      data,
    })
    return toHouse(house)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') return null
    throw error
  }
}

/** Create a new house owned by userId */
export async function createHouse(userId: number, input: HouseInput): Promise<House> {
  const { name, address, latitude, longitude, bankAccountNo } = input

  // Validate required fields
  if (!name || name.trim().length === 0) {
    throw new Error('House name is required')
  }
  if (!address || address.trim().length === 0) {
    throw new Error('House address is required')
  }
  if (latitude !== undefined && latitude !== null) {
    if (typeof latitude !== 'number' || Number.isNaN(latitude) || latitude < -90 || latitude > 90) {
      throw new Error('Invalid latitude: must be between -90 and 90')
    }
  }
  if (longitude !== undefined && longitude !== null) {
    if (typeof longitude !== 'number' || Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
      throw new Error('Invalid longitude: must be between -180 and 180')
    }
  }

  const house = await prisma.house.create({
    data: {
      name: name.trim(),
      address: address.trim(),
      latitude: latitude ?? null,
      longitude: longitude ?? null,
      ownerId: userId,
      bankAccountNo: bankAccountNo ?? null,
      status: 'ACTIVE',
    },
  })

  return {
    id: house.id,
    name: house.name,
    address: house.address,
    latitude: house.latitude ?? undefined,
    longitude: house.longitude ?? undefined,
    ownerId: house.ownerId,
    bankAccountNo: house.bankAccountNo ?? undefined,
    status: house.status,
    createdAt: house.createdAt,
    updatedAt: house.updatedAt,
  }
}

/** Get house by ID */
export async function getHouseById(id: number): Promise<House | null> {
  const house = await prisma.house.findUnique({
    where: { id },
  })
  if (!house) return null

  return {
    id: house.id,
    name: house.name,
    address: house.address,
    latitude: house.latitude ?? undefined,
    longitude: house.longitude ?? undefined,
    ownerId: house.ownerId,
    bankAccountNo: house.bankAccountNo ?? undefined,
    status: house.status,
    createdAt: house.createdAt,
    updatedAt: house.updatedAt,
  }
}

/** Get all houses owned by userId */
export async function getHousesByOwner(userId: number): Promise<House[]> {
  const houses = await prisma.house.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: 'desc' },
  })
  return houses.map(toHouse)
}

function toHouse(h: Prisma.HouseGetPayload<object>): House {
  return {
    id: h.id,
    name: h.name,
    address: h.address,
    latitude: h.latitude ?? undefined,
    longitude: h.longitude ?? undefined,
    ownerId: h.ownerId,
    bankAccountNo: h.bankAccountNo ?? undefined,
    status: h.status,
    createdAt: h.createdAt,
    updatedAt: h.updatedAt,
  }
}

/** Search the owner's management list, including inactive houses when requested. */
export async function searchOwnedHouses(ownerId: number, filters: {
  name?: string
  status?: 'ACTIVE' | 'INACTIVE'
  page: number
  pageSize: number
}) {
  const { name, status, page, pageSize } = filters
  const literalName = name?.replace(/[\\%_]/g, '\\$&')
  const where: Prisma.HouseWhereInput = {
    ownerId,
    status,
    name: literalName ? { contains: literalName } : undefined,
  }

  return prisma.$transaction(async (tx) => {
    const totalCount = await tx.house.count({ where })
    const totalPages = Math.ceil(totalCount / pageSize)
    const currentPage = Math.min(page, Math.max(totalPages, 1))
    const houses = totalCount === 0 ? [] : await tx.house.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    })

    return {
      houses: houses.map(toHouse),
      pagination: { page: currentPage, pageSize, totalCount, totalPages },
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })
}

/** Update house info */
export async function updateHouse(houseId: number, input: Partial<HouseInput>): Promise<House | null> {
  const { name, address, latitude, longitude, bankAccountNo } = input

  // Check if house exists
  const existing = await prisma.house.findUnique({ where: { id: houseId } })
  if (!existing) return null

  // Prepare update data (only include defined values)
  const data: Partial<HouseInput> = {}
  if (name !== undefined) {
    if (name.trim().length === 0) {
      throw new Error('House name cannot be empty')
    }
    data.name = name.trim()
  }
  if (address !== undefined) {
    if (address.trim().length === 0) {
      throw new Error('House address cannot be empty')
    }
    data.address = address.trim()
  }
  if (latitude !== undefined) {
    data.latitude = latitude
  }
  if (longitude !== undefined) {
    data.longitude = longitude
  }
  if (bankAccountNo !== undefined) {
    data.bankAccountNo = bankAccountNo ?? null
  }

  const updated = await prisma.house.update({
    where: { id: houseId },
    data,
  })

  return {
    id: updated.id,
    name: updated.name,
    address: updated.address,
    latitude: updated.latitude ?? undefined,
    longitude: updated.longitude ?? undefined,
    ownerId: updated.ownerId,
    bankAccountNo: updated.bankAccountNo ?? undefined,
    status: updated.status,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  }
}

/** Soft delete / deactivate a house */
export async function deactivateHouse(houseId: number): Promise<boolean> {
  // Check if house exists and is owned by user
  const result = await prisma.house.updateMany({
    where: { id: houseId, status: 'ACTIVE' },
    data: { status: 'INACTIVE' },
  })
  return result.count > 0
}

/** Deactivate an owned house without modifying its related records. */
export async function deactivateOwnedHouse(id: number, ownerId: number) {
  const ownedHouse = { id, ownerId }
  const result = await prisma.house.updateMany({
    where: { ...ownedHouse, status: 'ACTIVE' },
    data: { status: 'INACTIVE' },
  })
  if (result.count === 1) return 'deactivated'

  const house = await prisma.house.findUnique({ where: ownedHouse, select: { id: true } })
  return house ? 'already-inactive' : 'not-found'
}

/** Activate a house */
export async function activateHouse(houseId: number): Promise<boolean> {
  const result = await prisma.house.updateMany({
    where: { id: houseId, status: 'INACTIVE' },
    data: { status: 'ACTIVE' },
  })
  return result.count > 0
}

/** Get houses with filtering (for US-024) */
export async function searchHouses(filter: {
  ownerId?: number
  name?: string
  address?: string
  status?: string
  limit?: number
  offset?: number
}): Promise<{ houses: House[]; totalCount: number }> {
  const { ownerId, name, address, status, limit = 10, offset = 0 } = filter

  // Discovery always excludes inactive houses. Owners use getHousesByOwner for management.
  const where: Prisma.HouseWhereInput = { status: 'ACTIVE' }
  if (ownerId !== undefined) {
    where.ownerId = ownerId
  }
  if (name) {
    where.name = { contains: name }
  }
  if (address) {
    where.address = { contains: address }
  }
  if (status) {
    where.AND = { status }
  }

  const [houses, totalCount] = await prisma.$transaction([
    prisma.house.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.house.count({ where }),
  ])

  return {
    houses: houses.map((h) => ({
      id: h.id,
      name: h.name,
      address: h.address,
      latitude: h.latitude ?? undefined,
      longitude: h.longitude ?? undefined,
      ownerId: h.ownerId,
      bankAccountNo: h.bankAccountNo
        ? '****' + (h.bankAccountNo.length > 4 ? h.bankAccountNo.slice(-4) : '')
        : undefined,
      status: h.status,
      createdAt: h.createdAt,
      updatedAt: h.updatedAt,
    })),
    totalCount,
  }
}
