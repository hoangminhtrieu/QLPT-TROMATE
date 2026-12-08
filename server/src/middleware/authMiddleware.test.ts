import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { Request, Response, NextFunction } from 'express'

// Re-import auth middleware after mocks are set up
let authMiddleware: typeof import('./authMiddleware.js')

describe('Auth Middleware', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    process.env.JWT_SECRET = 'test-secret-key'

    // Import after mocking
    vi.resetModules()
  })

  afterEach(() => {
    delete process.env.JWT_SECRET
  })

  describe('authMiddleware', () => {
    it('should reject request without token', async () => {
      const jwtMock = {
        verify: vi.fn(() => {
          throw new Error('Invalid token')
        }),
        sign: vi.fn(() => 'mock-token'),
      }
      vi.mock('jsonwebtoken', () => jwtMock)

      authMiddleware = await import('./authMiddleware.js')

      const req = { cookies: {} } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      authMiddleware.authMiddleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
      expect(next).not.toHaveBeenCalled()
    })

    it('should attach user to request with valid token', async () => {
      const jwtMock = {
        verify: vi.fn(() => ({
          id: 1,
          email: 'test@example.com',
          roles: ['LANDLORD'],
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
        })),
        sign: vi.fn(() => 'mock-token'),
      }
      vi.mock('jsonwebtoken', () => jwtMock)

      authMiddleware = await import('./authMiddleware.js')

      const req = {
        cookies: { tromate_token: 'valid-token' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      authMiddleware.authMiddleware(req, res, next)

      expect((req as any).user).toEqual({
        id: 1,
        email: 'test@example.com',
        roles: ['LANDLORD'],
      })
      expect(next).toHaveBeenCalled()
    })

    it('should accept Bearer token from Authorization header', async () => {
      const jwtMock = {
        verify: vi.fn(() => ({
          id: 1,
          email: 'test@example.com',
          roles: ['LANDLORD'],
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
        })),
        sign: vi.fn(() => 'mock-token'),
      }
      vi.mock('jsonwebtoken', () => jwtMock)

      authMiddleware = await import('./authMiddleware.js')

      const req = {
        headers: { authorization: 'Bearer valid-token' },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      authMiddleware.authMiddleware(req, res, next)

      expect((req as any).user).toBeDefined()
      expect(next).toHaveBeenCalled()
    })
  })

  describe('roleMiddleware', () => {
    it('should allow access if user has required role', async () => {
      const jwtMock = {
        verify: vi.fn(() => ({
          id: 1,
          email: 'test@example.com',
          roles: ['LANDLORD', 'ADMIN'],
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
        })),
        sign: vi.fn(() => 'mock-token'),
      }
      vi.mock('jsonwebtoken', () => jwtMock)

      authMiddleware = await import('./authMiddleware.js')

      const req = {
        user: { id: 1, email: 'test@example.com', roles: ['LANDLORD', 'ADMIN'] },
      } as any as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      const middleware = authMiddleware.roleMiddleware(['ADMIN'])
      middleware(req, res, next)

      expect(next).toHaveBeenCalled()
    })

    it('should deny access if user lacks required role', async () => {
      const jwtMock = {
        verify: vi.fn(() => ({
          id: 1,
          email: 'test@example.com',
          roles: ['LANDLORD'],
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
        })),
        sign: vi.fn(() => 'mock-token'),
      }
      vi.mock('jsonwebtoken', () => jwtMock)

      authMiddleware = await import('./authMiddleware.js')

      const req = {
        user: { id: 1, email: 'test@example.com', roles: ['LANDLORD'] },
      } as any as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      const middleware = authMiddleware.roleMiddleware(['ADMIN'])
      middleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(403)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        },
      })
      expect(next).not.toHaveBeenCalled()
    })

    it('should deny access if user not authenticated', async () => {
      const jwtMock = {
        verify: vi.fn(() => ({
          id: 1,
          email: 'test@example.com',
          roles: ['LANDLORD'],
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
        })),
        sign: vi.fn(() => 'mock-token'),
      }
      vi.mock('jsonwebtoken', () => jwtMock)

      authMiddleware = await import('./authMiddleware.js')

      const req = {} as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      const middleware = authMiddleware.roleMiddleware(['ADMIN'])
      middleware(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(next).not.toHaveBeenCalled()
    })
  })
})
