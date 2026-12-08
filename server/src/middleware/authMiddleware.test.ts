import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { Request, Response } from 'express'

// vi.mock is hoisted — use vi.hoisted() so mockJwtVerify exists when the factory runs.
const { mockJwtVerify } = vi.hoisted(() => ({
  mockJwtVerify: vi.fn(),
}))

vi.mock('jsonwebtoken', () => ({
  default: { verify: mockJwtVerify, sign: vi.fn(() => 'mock-token') },
  verify: mockJwtVerify,
  sign: vi.fn(() => 'mock-token'),
}))

import { authMiddleware, roleMiddleware } from './authMiddleware.js'

describe('Auth Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.JWT_SECRET = 'test-secret-key'
  })

  afterEach(() => {
    delete process.env.JWT_SECRET
  })

  describe('authMiddleware', () => {
    it('should reject request without token', () => {
      const req = { cookies: {}, headers: {} } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      authMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
      expect(next).not.toHaveBeenCalled()
    })

    it('should attach user to request with valid token', () => {
      mockJwtVerify.mockReturnValue({
        id: 1,
        email: 'test@example.com',
        roles: ['LANDLORD'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
      })

      const req = {
        cookies: { tromate_token: 'valid-token' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      authMiddleware(req, res, next)

      expect((req as any).user).toEqual({
        id: 1,
        email: 'test@example.com',
        roles: ['LANDLORD'],
      })
      expect(next).toHaveBeenCalled()
    })

    it('should accept Bearer token from Authorization header', () => {
      mockJwtVerify.mockReturnValue({
        id: 1,
        email: 'test@example.com',
        roles: ['LANDLORD'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
      })

      const req = {
        cookies: {},
        headers: { authorization: 'Bearer valid-token' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      authMiddleware(req, res, next)

      expect((req as any).user).toBeDefined()
      expect(next).toHaveBeenCalled()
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
