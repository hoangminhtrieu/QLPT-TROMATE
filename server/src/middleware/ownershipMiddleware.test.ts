import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Request, Response } from 'express'

const { mockFindFirst } = vi.hoisted(() => ({
  mockFindFirst: vi.fn(),
}))

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({
    house: { findFirst: mockFindFirst },
    room: { findFirst: mockFindFirst },
    contract: { findFirst: mockFindFirst },
    invoice: { findFirst: mockFindFirst },
  })),
}))

import { ownershipMiddleware } from './ownershipMiddleware.js'

vi.mock('./authMiddleware.js', () => ({
  authMiddleware: vi.fn((req, res, next) => next()),
}))

describe('Ownership Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('house ownership', () => {
    it('should deny access when user does not own the house', async () => {
      mockFindFirst.mockResolvedValue({ id: 1, ownerId: 999 })

      const req = {
        params: { id: '1' },
        user: { id: 1, email: 'user@example.com', roles: ['LANDLORD'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(req as any).ownershipType = 'house'

      await ownershipMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(403)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Access denied: insufficient permissions' },
      })
      expect(next).not.toHaveBeenCalled()
    })

    it('should allow access when user owns the house', async () => {
      mockFindFirst.mockResolvedValue({ id: 1, ownerId: 1 })

      const req = {
        params: { id: '1' },
        user: { id: 1, email: 'owner@example.com', roles: ['LANDLORD'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(req as any).ownershipType = 'house'

      await ownershipMiddleware(req, res, next)

      expect(next).toHaveBeenCalled()
      expect((req as any).house).toEqual({ id: 1, ownerId: 1 })
    })

    it('should return 404 for non-existent house', async () => {
      mockFindFirst.mockResolvedValue(null)

      const req = {
        params: { id: '999' },
        user: { id: 1, email: 'user@example.com', roles: ['LANDLORD'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(req as any).ownershipType = 'house'

      await ownershipMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(404)
      expect(next).not.toHaveBeenCalled()
    })
  })

  describe('room ownership via house', () => {
    it('should allow access when user owns the house of the room', async () => {
      mockFindFirst.mockResolvedValue({
        id: 5,
        house: { id: 1, ownerId: 1 },
      })

      const req = {
        params: { id: '5' },
        user: { id: 1, email: 'owner@example.com', roles: ['LANDLORD'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(req as any).ownershipType = 'room'

      await ownershipMiddleware(req, res, next)

      expect(next).toHaveBeenCalled()
      expect((req as any).house).toEqual({ id: 1, ownerId: 1 })
    })

    it('should deny access when room belongs to another house', async () => {
      mockFindFirst.mockResolvedValue({
        id: 5,
        house: { id: 1, ownerId: 999 },
      })

      const req = {
        params: { id: '5' },
        user: { id: 1, email: 'user@example.com', roles: ['LANDLORD'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(req as any).ownershipType = 'room'

      await ownershipMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(403)
      expect(next).not.toHaveBeenCalled()
    })
  })

  describe('contract ownership via room.house', () => {
    it('should allow access when user owns the contract', async () => {
      mockFindFirst.mockResolvedValue({
        id: 10,
        room: { house: { id: 1, ownerId: 1 } },
      })

      const req = {
        params: { id: '10' },
        user: { id: 1, email: 'owner@example.com', roles: ['LANDLORD'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(req as any).ownershipType = 'contract'

      await ownershipMiddleware(req, res, next)

      expect(next).toHaveBeenCalled()
      expect((req as any).house).toEqual({ id: 1, ownerId: 1 })
    })
  })

  describe('invoice ownership via contract.room.house', () => {
    it('should allow access when user owns the invoice', async () => {
      mockFindFirst.mockResolvedValue({
        id: 20,
        contract: { room: { house: { id: 1, ownerId: 1 } } },
      })

      const req = {
        params: { id: '20' },
        user: { id: 1, email: 'owner@example.com', roles: ['LANDLORD'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(req as any).ownershipType = 'invoice'

      await ownershipMiddleware(req, res, next)

      expect(next).toHaveBeenCalled()
      expect((req as any).house).toEqual({ id: 1, ownerId: 1 })
    })
  })

  it('should return 500 when ownershipType is missing', async () => {
    const req = {
      params: { id: '1' },
      user: { id: 1, email: 'user@example.com', roles: ['LANDLORD'] },
    } as unknown as Request
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as Response
    const next = vi.fn()

    await ownershipMiddleware(req, res, next)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(next).not.toHaveBeenCalled()
  })

  it('should return 404 when resource not found', async () => {
    mockFindFirst.mockResolvedValue(null)

    const req = {
      params: { id: '999' },
      user: { id: 1, email: 'user@example.com', roles: ['LANDLORD'] },
    } as unknown as Request
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as Response
    const next = vi.fn()

    ;(req as any).ownershipType = 'house'

    await ownershipMiddleware(req, res, next)

    expect(res.status).toHaveBeenCalledWith(404)
    expect(next).not.toHaveBeenCalled()
  })
})
