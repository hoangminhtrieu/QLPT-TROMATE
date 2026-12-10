import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { Request, Response, NextFunction } from 'express'
import * as houseController from '../controllers/houseController.js'
import * as houseService from '../services/houseService.js'

vi.mock('../services/houseService.js')

type MockRequest = Request & { user?: { id: number; roles: string[] } }

describe('houseController', () => {
  let req: Partial<MockRequest>
  let res: Partial<Response>
  let next: NextFunction

  beforeEach(() => {
    req = {
      body: {},
      params: {},
      query: {},
      ip: '127.0.0.1',
      headers: { 'user-agent': 'test-agent' },
      user: { id: 1, roles: ['LANDLORD'] },
    }
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      cookie: vi.fn().mockReturnThis(),
      clearCookie: vi.fn().mockReturnThis(),
    }
    next = vi.fn()
    vi.clearAllMocks()
  })

  describe('createHouse', () => {
    it('should return 401 if not authenticated', async () => {
      delete req.user

      await houseController.createHouse(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    })

    it('should return 403 if not LANDLORD', async () => {
      req.user = { id: 1, roles: ['TENANT'] }

      await houseController.createHouse(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(403)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only LANDLORD can create houses' },
      })
    })

    it('should create house and return 201', async () => {
      const mockHouse = {
        id: 1,
        name: 'Test House',
        address: '123 Street',
        latitude: undefined,
        longitude: undefined,
        ownerId: 1,
        bankAccountNo: undefined,
        status: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      vi.mocked(houseService.createHouse).mockResolvedValue(mockHouse)

      req.body = {
        name: 'Test House',
        address: '123 Street',
      }

      await houseController.createHouse(req as Request, res as Response, next)

      expect(houseService.createHouse).toHaveBeenCalledWith(1, req.body)
      expect(res.status).toHaveBeenCalledWith(201)
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockHouse,
        message: 'House created successfully',
      })
    })

    it('should pass errors to next', async () => {
      const error = new Error('Validation error')
      vi.mocked(houseService.createHouse).mockRejectedValue(error)

      await houseController.createHouse(req as Request, res as Response, next)

      expect(next).toHaveBeenCalledWith(error)
    })
  })

  describe('getMyHouses', () => {
    it('should return 401 if not authenticated', async () => {
      delete req.user

      await houseController.getMyHouses(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(401)
    })

    it('should return user\'s houses', async () => {
      const mockHouses = [
        { id: 1, name: 'House 1', address: '123 St', ownerId: 1, status: 'ACTIVE', createdAt: new Date(), updatedAt: new Date(), latitude: undefined, longitude: undefined, bankAccountNo: undefined },
        { id: 2, name: 'House 2', address: '456 St', ownerId: 1, status: 'ACTIVE', createdAt: new Date(), updatedAt: new Date(), latitude: undefined, longitude: undefined, bankAccountNo: undefined },
      ]

      vi.mocked(houseService.getHousesByOwner).mockResolvedValue(mockHouses)

      await houseController.getMyHouses(req as Request, res as Response, next)

      expect(houseService.getHousesByOwner).toHaveBeenCalledWith(1)
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockHouses,
      })
    })
  })

  describe('updateHouse', () => {
    it('should return 401 if not authenticated', async () => {
      delete req.user

      await houseController.updateHouse(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(401)
    })

    it('should return 400 if invalid house id', async () => {
      req.params = { id: 'abc' }

      await houseController.updateHouse(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })

    it('should return 404 if house not found', async () => {
      req.params = { id: '1' }
      vi.mocked(houseService.getHouseById).mockResolvedValue(null)

      await houseController.updateHouse(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(404)
    })

    it('should return 403 if not owner', async () => {
      req.params = { id: '1' }
      req.user = { id: 2, roles: ['LANDLORD'] }
      vi.mocked(houseService.getHouseById).mockResolvedValue({ id: 1, ownerId: 999, name: 'Test', address: '123 St', status: 'ACTIVE', createdAt: new Date(), updatedAt: new Date(), latitude: undefined, longitude: undefined, bankAccountNo: undefined })

      await houseController.updateHouse(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(403)
    })

    it('should update house', async () => {
      req.params = { id: '1' }
      req.body = { name: 'Updated Name' }
      req.user = { id: 1, roles: ['LANDLORD'] }
      vi.mocked(houseService.getHouseById).mockResolvedValue({ id: 1, ownerId: 1, name: 'Test', address: '123 St', status: 'ACTIVE', createdAt: new Date(), updatedAt: new Date(), latitude: undefined, longitude: undefined, bankAccountNo: undefined })
      vi.mocked(houseService.updateHouse).mockResolvedValue({
        id: 1,
        name: 'Updated Name',
        address: '123 St',
        ownerId: 1,
        status: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
        latitude: undefined,
        longitude: undefined,
        bankAccountNo: undefined,
      })

      await houseController.updateHouse(req as Request, res as Response, next)

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: expect.any(Object),
        message: 'House updated successfully',
      })
    })
  })

  describe('deactivateHouse', () => {
    it('should return 401 if not authenticated', async () => {
      delete req.user

      await houseController.deactivateHouse(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(401)
    })

    it('should return 400 if house already inactive', async () => {
      req.params = { id: '1' }
      req.user = { id: 1, roles: ['LANDLORD'] }
      vi.mocked(houseService.getHouseById).mockResolvedValue({ id: 1, ownerId: 1, name: 'Test', address: '123 St', status: 'INACTIVE', createdAt: new Date(), updatedAt: new Date(), latitude: undefined, longitude: undefined, bankAccountNo: undefined })
      vi.mocked(houseService.deactivateHouse).mockResolvedValue(false)

      await houseController.deactivateHouse(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })

    it('should deactivate house', async () => {
      req.params = { id: '1' }
      req.user = { id: 1, roles: ['LANDLORD'] }
      vi.mocked(houseService.getHouseById).mockResolvedValue({ id: 1, ownerId: 1, name: 'Test', address: '123 St', status: 'ACTIVE', createdAt: new Date(), updatedAt: new Date(), latitude: undefined, longitude: undefined, bankAccountNo: undefined })
      vi.mocked(houseService.deactivateHouse).mockResolvedValue(true)

      await houseController.deactivateHouse(req as Request, res as Response, next)

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'House deactivated successfully',
      })
    })
  })

  describe('searchHouses', () => {
    it('should return 401 if not authenticated', async () => {
      delete req.user

      await houseController.searchHouses(req as Request, res as Response, next)

      expect(res.status).toHaveBeenCalledWith(401)
    })

    it('should search houses', async () => {
      req.query = { name: 'Test' }
      req.user = { id: 1, roles: ['LANDLORD'] }

      vi.mocked(houseService.searchHouses).mockResolvedValue({
        houses: [{ id: 1, name: 'Test House', address: '123 St', ownerId: 1, status: 'ACTIVE', createdAt: new Date(), updatedAt: new Date(), latitude: undefined, longitude: undefined, bankAccountNo: undefined }],
        totalCount: 1,
      })

      await houseController.searchHouses(req as Request, res as Response, next)

      expect(houseService.searchHouses).toHaveBeenCalledWith({
        ownerId: 1,
        name: 'Test',
        address: undefined,
        status: undefined,
        limit: 10,
        offset: 0,
      })
    })

    it('should use query params for pagination', async () => {
      req.query = { limit: '20', offset: '10', ownerId: '5' }
      req.user = { id: 1, roles: ['LANDLORD'] }

      await houseController.searchHouses(req as Request, res as Response, next)

      expect(houseService.searchHouses).toHaveBeenCalledWith({
        ownerId: 5,
        limit: 20,
        offset: 10,
      })
    })
  })
})
