import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { Request, Response } from 'express'
import * as authService from '../services/authService.js'
import * as authController from '../controllers/authController.js'

// Mock dependencies
vi.mock('../services/authService', () => ({
  register: vi.fn(),
  login: vi.fn(),
  getUserById: vi.fn(),
  invalidateTokens: vi.fn(),
}))
vi.mock('jsonwebtoken', () => ({
  sign: vi.fn(() => 'mock-token'),
}))

describe('Auth Controller', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('register', () => {
    it('should register user successfully', async () => {
      const req = {
        body: {
          email: 'test@example.com',
          password: 'password123',
          fullName: 'Test User',
          phone: '0901234567',
          roles: ['LANDLORD'],
        },
      } as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      ;(authService.register as any).mockResolvedValue({
        user: {
          id: 1,
          email: 'test@example.com',
          fullName: 'Test User',
          phone: '0901234567',
          roles: ['LANDLORD'],
          status: 'ACTIVE',
        },
        token: 'mock-token',
      })

      await authController.register(req, res, next)

      expect(authService.register).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        fullName: 'Test User',
        phone: '0901234567',
        roles: ['LANDLORD'],
      })
      expect(res.status).toHaveBeenCalledWith(201)
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          user: {
            id: 1,
            email: 'test@example.com',
            fullName: 'Test User',
            phone: '0901234567',
            roles: ['LANDLORD'],
            status: 'ACTIVE',
          },
          token: 'mock-token',
        },
      })
    })

    it('should handle registration errors', async () => {
      const req = {
        body: {
          email: 'test@example.com',
          password: 'password123',
          fullName: 'Test User',
        },
      } as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      ;(authService.register as any).mockRejectedValue(
        new Error('Email already exists')
      )

      await authController.register(req, res, next)

      expect(next).toHaveBeenCalledWith(new Error('Email already exists'))
    })
  })

  describe('login', () => {
    it('should login user successfully and set cookie', async () => {
      const req = {
        body: {
          email: 'test@example.com',
          password: 'password123',
        },
      } as Request

      const res = {
        cookie: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      ;(authService.login as any).mockResolvedValue({
        user: {
          id: 1,
          email: 'test@example.com',
          fullName: 'Test User',
          roles: ['LANDLORD'],
          status: 'ACTIVE',
        },
        token: 'mock-token',
      })

      await authController.login(req, res, next)

      expect(authService.login).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      })
      expect(res.cookie).toHaveBeenCalledWith('tromate_token', 'mock-token', {
        httpOnly: true,
        secure: false,
        sameSite: 'strict',
        maxAge: 604800000,
      })
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          id: 1,
          email: 'test@example.com',
          fullName: 'Test User',
          roles: ['LANDLORD'],
          status: 'ACTIVE',
        },
      })
    })

    it('should handle login errors', async () => {
      const req = {
        body: {
          email: 'test@example.com',
          password: 'wrongpassword',
        },
      } as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      ;(authService.login as any).mockRejectedValue(
        new Error('Invalid email or password')
      )

      await authController.login(req, res, next)

      expect(next).toHaveBeenCalledWith(new Error('Invalid email or password'))
    })
  })

  describe('me', () => {
    it('should return current user profile', async () => {
      const req = {
        user: { id: 1 },
      } as any as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      ;(authService.getUserById as any).mockResolvedValue({
        id: 1,
        email: 'test@example.com',
        fullName: 'Test User',
        roles: ['LANDLORD'],
        status: 'ACTIVE',
      })

      await authController.me(req, res, next)

      expect(authService.getUserById).toHaveBeenCalledWith(1)
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          id: 1,
          email: 'test@example.com',
          fullName: 'Test User',
          roles: ['LANDLORD'],
          status: 'ACTIVE',
        },
      })
    })

    it('should return 401 if not authenticated', async () => {
      const req = {} as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      await authController.me(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
    })

    it('should return 404 if user not found', async () => {
      const req = {
        user: { id: 999 },
      } as any as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      ;(authService.getUserById as any).mockResolvedValue(null)

      await authController.me(req, res, next)

      expect(res.status).toHaveBeenCalledWith(404)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'User not found',
        },
      })
    })
  })

  describe('logout', () => {
    it('should invalidate token server-side and clear cookie', async () => {
      const req = { user: { id: 1 } } as any

      const res = {
        clearCookie: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      ;(authService.invalidateTokens as any).mockResolvedValue(undefined)

      await authController.logout(req, res)

      expect(authService.invalidateTokens).toHaveBeenCalledWith(1)
      expect(res.clearCookie).toHaveBeenCalledWith('tromate_token', {
        httpOnly: true,
        secure: false,
        sameSite: 'strict',
      })
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Logged out successfully',
      })
    })

    it('should still clear cookie even if user not in request', async () => {
      const req = {} as any

      const res = {
        clearCookie: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      await authController.logout(req, res)

      expect(authService.invalidateTokens).not.toHaveBeenCalled()
      expect(res.clearCookie).toHaveBeenCalled()
    })
  })
})
