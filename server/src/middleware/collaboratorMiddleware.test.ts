import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Request, Response } from 'express'

const { mockFindFirst, mockFindMany } = vi.hoisted(() => ({
  mockFindFirst: vi.fn(),
  mockFindMany: vi.fn(),
}))

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({
    houseCollaborator: {
      findFirst: mockFindFirst,
      findMany: mockFindMany,
    },
  })),
}))

import { collaboratorMiddleware, getCollaboratorHouses } from './collaboratorMiddleware.js'

vi.mock('./authMiddleware.js', () => ({
  authMiddleware: vi.fn((req, res, next) => next()),
}))

describe('Collaborator Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('collaboratorMiddleware', () => {
    it('should skip when user is not COLLABORATOR', async () => {
      const req = {
        user: { id: 1, email: 'landlord@example.com', roles: ['LANDLORD'] },
        params: { id: '1' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorMiddleware(req, res, next)

      expect(next).toHaveBeenCalled()
      expect(res.status).not.toHaveBeenCalled()
    })

    it('should allow access when user is collaborator of the house', async () => {
      mockFindFirst.mockResolvedValue({ id: 1, userId: 1, houseId: 1 })

      const req = {
        user: { id: 1, email: 'collaborator@example.com', roles: ['COLLABORATOR'] },
        params: { id: '1' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorMiddleware(req, res, next)

      expect(next).toHaveBeenCalled()
      expect((req as any).houseId).toBe(1)
    })

    it('should deny access when user is COLLABORATOR but not assigned to house', async () => {
      mockFindFirst.mockResolvedValue(null)

      const req = {
        user: { id: 1, email: 'collaborator@example.com', roles: ['COLLABORATOR'] },
        params: { id: '999' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(403)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Access denied: you are not a collaborator of this house' },
      })
      expect(next).not.toHaveBeenCalled()
    })

    it('should return 400 for invalid house id', async () => {
      const req = {
        user: { id: 1, email: 'collaborator@example.com', roles: ['COLLABORATOR'] },
        params: { id: 'invalid' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
      expect(next).not.toHaveBeenCalled()
    })

    it('should return 401 when not authenticated', async () => {
      const req = {} as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(next).not.toHaveBeenCalled()
    })
  })

  describe('getCollaboratorHouses', () => {
    it('should return houses user is collaborator of', async () => {
      mockFindMany.mockResolvedValue([
        { id: 1, userId: 1, houseId: 5, house: { id: 5, name: 'House A' } },
        { id: 2, userId: 1, houseId: 10, house: { id: 10, name: 'House B' } },
      ])

      const houses = await getCollaboratorHouses(1)

      expect(houses).toHaveLength(2)
      expect(houses[0].house.name).toBe('House A')
    })
  })
})
