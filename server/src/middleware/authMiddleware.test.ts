import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { Request, Response } from 'express'

const { mockJwtVerify, mockFindUnique } = vi.hoisted(() => ({
  mockJwtVerify: vi.fn(),
  mockFindUnique: vi.fn(),
}))

vi.mock('jsonwebtoken', () => ({
  default: { verify: mockJwtVerify, sign: vi.fn(() => 'mock-token') },
  verify: mockJwtVerify,
  sign: vi.fn(() => 'mock-token'),
}))

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({
    user: { findUnique: mockFindUnique },
    session: { findFirst: vi.fn().mockResolvedValue(null) },
  })),
}))

import { authMiddleware, roleMiddleware } from './authMiddleware.js'

const validDecoded = {
  id: 1,
  email: 'test@example.com',
  roles: ['LANDLORD'],
  tokenVersion: 0,
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
}

describe('Auth Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.JWT_SECRET = 'test-secret-key'
  })

  afterEach(() => {
    delete process.env.JWT_SECRET
  })

  describe('authMiddleware', () => {
    it('should reject request without token', async () => {
      const req = { cookies: {}, headers: {} } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
      expect(next).not.toHaveBeenCalled()
    })

    it('should attach user to request with valid token', async () => {
      mockJwtVerify.mockReturnValue(validDecoded)
      mockFindUnique.mockResolvedValue({ tokenVersion: 0, status: 'ACTIVE' })

      const req = {
        cookies: { tromate_token: 'valid-token' },
        headers: {},
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authMiddleware(req, res, next)

      expect((req as any).user).toEqual({
        id: 1,
        email: 'test@example.com',
        roles: ['LANDLORD'],
        token: 'valid-token',
      })
      expect(next).toHaveBeenCalled()
    })

    it('should accept Bearer token from Authorization header', async () => {
      mockJwtVerify.mockReturnValue(validDecoded)
      mockFindUnique.mockResolvedValue({ tokenVersion: 0, status: 'ACTIVE' })

      const req = {
        cookies: {},
        headers: { authorization: 'Bearer valid-token' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authMiddleware(req, res, next)

      expect((req as any).user).toBeDefined()
      expect(next).toHaveBeenCalled()
    })

    it('should reject token after logout (tokenVersion mismatch)', async () => {
      mockJwtVerify.mockReturnValue({ ...validDecoded, tokenVersion: 0 })
      // tokenVersion incremented after logout
      mockFindUnique.mockResolvedValue({ tokenVersion: 1, status: 'ACTIVE' })

      const req = {
        cookies: { tromate_token: 'old-token' },
        headers: {},
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Token invalidated' },
      })
      expect(next).not.toHaveBeenCalled()
    })

    it('should reject token for inactive account', async () => {
      mockJwtVerify.mockReturnValue(validDecoded)
      mockFindUnique.mockResolvedValue({ tokenVersion: 0, status: 'INACTIVE' })

      const req = {
        cookies: { tromate_token: 'valid-token' },
        headers: {},
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(next).not.toHaveBeenCalled()
    })

    it('should reject invalid JWT signature', async () => {
      mockJwtVerify.mockImplementation(() => { throw new Error('invalid signature') })

      const req = {
        cookies: { tromate_token: 'bad-token' },
        headers: {},
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' },
      })
    })
  })

  describe('roleMiddleware', () => {
    it('should allow access if user has required role', () => {
      const req = {
        user: { id: 1, email: 'test@example.com', roles: ['LANDLORD'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      roleMiddleware(['LANDLORD'])(req, res, next)

      expect(next).toHaveBeenCalled()
    })

    it('should deny access if user lacks required role', () => {
      const req = {
        user: { id: 1, email: 'test@example.com', roles: ['TENANT'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      roleMiddleware(['LANDLORD'])(req, res, next)

      expect(res.status).toHaveBeenCalledWith(403)
      expect(next).not.toHaveBeenCalled()
    })

    it('should deny access if user not authenticated', () => {
      const req = {} as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      roleMiddleware(['LANDLORD'])(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(next).not.toHaveBeenCalled()
    })
  })
})
