import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { PrismaClient } from '@prisma/client'
import * as houseService from '../services/houseService.js'

const prisma = new PrismaClient()

// House.ownerId has no foreign key, so these fixtures use owner ids that no real account can have.
// Cleanup is scoped to exactly these ids: the previous version created houses for the hard-coded owners 1 and 2
// and never deleted them, so every run polluted the database and made the counting assertions fail.
const OWNER_A = 910_000_000 + (Date.now() % 1_000_000)
const OWNER_B = OWNER_A + 1
const cleanFixtures = () =>
  prisma.house.deleteMany({ where: { OR: [{ name: { startsWith: 'Test House' } }, { ownerId: { in: [OWNER_A, OWNER_B] } }] } })

describe('houseService', () => {
  beforeEach(cleanFixtures)
  afterEach(cleanFixtures)

  describe('createHouse', () => {
    it('should create a house with required fields', async () => {
      const result = await houseService.createHouse(OWNER_A, {
        name: 'Test House 1',
        address: '123 Test Street, Hanoi',
      })

      expect(result.id).toBeGreaterThan(0)
      expect(result.name).toBe('Test House 1')
      expect(result.address).toBe('123 Test Street, Hanoi')
      expect(result.ownerId).toBe(OWNER_A)
      expect(result.status).toBe('ACTIVE')
      expect(result.latitude).toBeUndefined()
      expect(result.longitude).toBeUndefined()
    })

    it('should create a house with optional fields', async () => {
      const result = await houseService.createHouse(OWNER_A, {
        name: 'Test House 2',
        address: '456 Another Street, Hanoi',
        latitude: 21.0285,
        longitude: 105.8542,
        bankAccountNo: '1234567890',
      })

      expect(result.name).toBe('Test House 2')
      expect(result.latitude).toBe(21.0285)
      expect(result.longitude).toBe(105.8542)
      expect(result.bankAccountNo).toBe('1234567890')
    })

    it('should trim whitespace from name and address', async () => {
      const result = await houseService.createHouse(OWNER_A, {
        name: '  Test House 3  ',
        address: '  789 Trimmed Street  ',
      })

      expect(result.name).toBe('Test House 3')
      expect(result.address).toBe('789 Trimmed Street')
    })

    it('should throw error if name is empty', async () => {
      await expect(
        houseService.createHouse(OWNER_A, {
          name: '',
          address: '123 Test Street',
        })
      ).rejects.toThrow('House name is required')
    })

    it('should throw error if address is empty', async () => {
      await expect(
        houseService.createHouse(OWNER_A, {
          name: 'Test House',
          address: '',
        })
      ).rejects.toThrow('House address is required')
    })
  })

  describe('getHouseById', () => {
    it('should return house by ID', async () => {
      const created = await houseService.createHouse(OWNER_A, {
        name: 'Test House for get',
        address: '123 Test Street',
      })

      const result = await houseService.getHouseById(created.id)

      expect(result).not.toBeNull()
      expect(result?.id).toBe(created.id)
      expect(result?.name).toBe('Test House for get')
    })

    it('should return null for non-existent house', async () => {
      const result = await houseService.getHouseById(999999)
      expect(result).toBeNull()
    })
  })

  describe('getHousesByOwner', () => {
    it('should return houses for owner', async () => {
      await houseService.createHouse(OWNER_A, {
        name: 'House 1 for Owner 1',
        address: '123 Street',
      })
      await houseService.createHouse(OWNER_A, {
        name: 'House 2 for Owner 1',
        address: '456 Street',
      })
      await houseService.createHouse(OWNER_B, {
        name: 'House for Owner 2',
        address: '789 Street',
      })

      const result = await houseService.getHousesByOwner(OWNER_A)

      expect(result.length).toBe(2)
      expect(result[0].name).toBe('House 2 for Owner 1')
      expect(result[1].name).toBe('House 1 for Owner 1')
    })
  })

  describe('updateHouse', () => {
    it('should update house info', async () => {
      const created = await houseService.createHouse(OWNER_A, {
        name: 'Original Name',
        address: 'Original Address',
      })

      const result = await houseService.updateHouse(created.id, {
        name: 'Updated Name',
        address: 'Updated Address',
        latitude: 21.0285,
        longitude: 105.8542,
        bankAccountNo: '9876543210',
      })

      expect(result).not.toBeNull()
      expect(result?.name).toBe('Updated Name')
      expect(result?.address).toBe('Updated Address')
      expect(result?.latitude).toBe(21.0285)
      expect(result?.longitude).toBe(105.8542)
      expect(result?.bankAccountNo).toBe('9876543210')
    })

    it('should allow partial updates', async () => {
      const created = await houseService.createHouse(OWNER_A, {
        name: 'Original Name',
        address: 'Original Address',
      })

      const result = await houseService.updateHouse(created.id, {
        name: 'New Name Only',
      })

      expect(result?.name).toBe('New Name Only')
      expect(result?.address).toBe('Original Address')
    })

    it('should throw error if name is empty after trim', async () => {
      const created = await houseService.createHouse(OWNER_A, {
        name: 'Original Name',
        address: 'Original Address',
      })

      await expect(
        houseService.updateHouse(created.id, {
          name: '   ',
        })
      ).rejects.toThrow('House name cannot be empty')
    })

    it('should return null for non-existent house', async () => {
      const result = await houseService.updateHouse(999999, {
        name: 'New Name',
      })
      expect(result).toBeNull()
    })
  })

  describe('deactivateHouse', () => {
    it('should deactivate active house', async () => {
      const created = await houseService.createHouse(OWNER_A, {
        name: 'House to Deactivate',
        address: '123 Street',
      })

      const result = await houseService.deactivateHouse(created.id)

      expect(result).toBe(true)

      const house = await houseService.getHouseById(created.id)
      expect(house?.status).toBe('INACTIVE')
    })

    it('should return false if house already inactive', async () => {
      const created = await houseService.createHouse(OWNER_A, {
        name: 'House to Deactivate',
        address: '123 Street',
      })

      await houseService.deactivateHouse(created.id)
      const result = await houseService.deactivateHouse(created.id)

      expect(result).toBe(false)
    })
  })

  describe('activateHouse', () => {
    it('should activate inactive house', async () => {
      const created = await houseService.createHouse(OWNER_A, {
        name: 'House to Activate',
        address: '123 Street',
      })

      await houseService.deactivateHouse(created.id)
      const result = await houseService.activateHouse(created.id)

      expect(result).toBe(true)

      const house = await houseService.getHouseById(created.id)
      expect(house?.status).toBe('ACTIVE')
    })

    it('should return false if house already active', async () => {
      const created = await houseService.createHouse(OWNER_A, {
        name: 'House to Activate',
        address: '123 Street',
      })

      const result = await houseService.activateHouse(created.id)

      expect(result).toBe(false)
    })
  })

  describe('searchHouses', () => {
    beforeEach(async () => {
      await houseService.createHouse(OWNER_A, {
        name: 'House A in District 1',
        address: '123 District 1',
      })
      await houseService.createHouse(OWNER_A, {
        name: 'House B in District 2',
        address: '456 District 2',
      })
      await houseService.createHouse(OWNER_B, {
        name: 'House C for Owner 2',
        address: '789 District 3',
      })
    })

    it('should search by owner', async () => {
      const result = await houseService.searchHouses({ ownerId: OWNER_A })

      expect(result.houses.length).toBe(2)
      expect(result.totalCount).toBe(2)
    })

    it('should search by name', async () => {
      const result = await houseService.searchHouses({ ownerId: OWNER_A, name: 'House A' })

      expect(result.houses.length).toBe(1)
      expect(result.houses[0].name).toBe('House A in District 1')
    })

    it('should search by address', async () => {
      const result = await houseService.searchHouses({ ownerId: OWNER_A, address: 'District 2' })

      expect(result.houses.length).toBe(1)
      expect(result.houses[0].address).toBe('456 District 2')
    })

    it('should support pagination', async () => {
      const result = await houseService.searchHouses({ ownerId: OWNER_A, limit: 1, offset: 0 })

      expect(result.houses.length).toBe(1)
      expect(result.totalCount).toBe(2)
      expect(result.houses).toHaveLength(1)
    })

    it('should return empty array when no matches', async () => {
      const result = await houseService.searchHouses({ name: 'NonExistent' })

      expect(result.houses.length).toBe(0)
      expect(result.totalCount).toBe(0)
    })
  })
})
