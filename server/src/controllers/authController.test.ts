import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Request, Response } from 'express'
import * as authService from '../services/authService.js'
import * as authController from '../controllers/authController.js'

// Mock dependencies
vi.mock('../services/authService', () => ({
  register: vi.fn(),
  login: vi.fn(),
  getUserById: vi.fn(),
  getUserByEmail: vi.fn(),
  logout: vi.fn(),
  createResetPasswordToken: vi.fn(),
  checkResetRateLimit: vi.fn(),
  validateResetToken: vi.fn(),
  completePasswordReset: vi.fn(),
  updateUserProfile: vi.fn(),
  updateUserRoles: vi.fn(),
}))
vi.mock('../services/auditService.js', () => ({ logAuditEvent: vi.fn() }))
vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({ user: { findUnique: vi.fn().mockResolvedValue(null) } })),
}))

describe('authController', () => {
  // Clear rate limit stores before each test
  beforeEach(() => {
    vi.clearAllMocks()
    authController.clearFailedLoginStore()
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
    const createMockReq = (body: any): Partial<Request> => ({
      body,
      ip: '127.0.0.1',
      socket: { remoteAddress: '127.0.0.1' } as any,
      headers: {},
    })

    it('should login user successfully and set cookie', async () => {
      const req = createMockReq({
        email: 'test@example.com',
        password: 'password123',
      }) as Request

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
      }, { userAgent: undefined, ipAddress: '127.0.0.1' })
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
      const req = createMockReq({
        email: 'test@example.com',
        password: 'wrongpassword',
      }) as Request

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

    it('should return 429 on the sixth failed login attempt', async () => {
      const req = createMockReq({
        email: 'test@example.com',
        password: 'wrongpassword',
      }) as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
        set: vi.fn().mockReturnThis(),
      } as unknown as Response

      const next = vi.fn()

      // Mock all 5 failed attempts
      for (let i = 0; i < 5; i++) {
        vi.clearAllMocks()
        ;(authService.login as any).mockRejectedValue(
          new Error('Invalid email or password')
        )

        await authController.login(req, res, next)

        expect(next).toHaveBeenCalled()
        expect(res.status).not.toHaveBeenCalledWith(429)
      }

      // The next attempt should trigger rate limiting.
      vi.clearAllMocks()
      ;(authService.login as any).mockRejectedValue(
        new Error('Invalid email or password')
      )

      await authController.login(req, res, next)

      expect(res.status).toHaveBeenCalledWith(429)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: expect.stringContaining('Too many login attempts'),
        },
      })
      expect(res.set).toHaveBeenCalledWith('Retry-After', expect.any(String))
      expect(next).not.toHaveBeenCalled()
    })

    it('should clear rate limit on successful login', async () => {
      const req = createMockReq({
        email: 'test@example.com',
        password: 'wrongpassword',
      }) as Request

      const statusSpy = vi.fn()
      const res = {
        cookie: vi.fn().mockReturnThis(),
        json: vi.fn(),
        status: statusSpy.mockReturnThis(),
        set: vi.fn().mockReturnThis(),
      } as unknown as Response

      const next = vi.fn()

      // Simulate 5 failed attempts (still within limit, next gets called)
      for (let i = 0; i < 5; i++) {
        vi.clearAllMocks()
        ;(authService.login as any).mockRejectedValue(
          new Error('Invalid email or password')
        )
        await authController.login(req, res, next)
        next.mockClear()
      }

      // 6th attempt - rate limited (count=6, which is > 5)
      vi.clearAllMocks()
      ;(authService.login as any).mockRejectedValue(
        new Error('Invalid email or password')
      )
      await authController.login(req, res, next)

      expect(statusSpy).toHaveBeenCalledWith(429)

      // Security behaviour (US-018): while locked, even correct credentials are refused WITHOUT being evaluated
      vi.clearAllMocks()
      ;(authService.login as any).mockResolvedValue({
        user: { id: 1, email: 'test@example.com', fullName: 'Test User', roles: ['LANDLORD'], status: 'ACTIVE' },
        token: 'mock-token',
      })
      const lockedRes = {
        cookie: vi.fn().mockReturnThis(),
        json: vi.fn(),
        status: vi.fn().mockReturnThis(),
        set: vi.fn().mockReturnThis(),
      } as unknown as Response
      await authController.login(req as Request, lockedRes, next)
      expect(lockedRes.status).toHaveBeenCalledWith(429)
      expect(authService.login).not.toHaveBeenCalled()
      expect(lockedRes.cookie).not.toHaveBeenCalled()

      // Once the lock window has expired (simulated by clearing the store) a successful login works and resets the counter
      authController.clearFailedLoginStore()
      vi.clearAllMocks()
      ;(authService.login as any).mockResolvedValue({
        user: { id: 1, email: 'test@example.com', fullName: 'Test User', roles: ['LANDLORD'], status: 'ACTIVE' },
        token: 'mock-token',
      })

      const successStatusSpy = vi.fn().mockReturnThis()
      const successRes = {
        cookie: vi.fn().mockReturnThis(),
        json: vi.fn(),
        status: successStatusSpy,
        set: vi.fn().mockReturnThis(),
      } as unknown as Response

      await authController.login(req as Request, successRes, next)

      expect(successStatusSpy).not.toHaveBeenCalledWith(429)
      expect(successRes.cookie).toHaveBeenCalled()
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
      const req = { user: { id: 1, token: 'mock-token' } } as unknown as Request

      const res = {
        clearCookie: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      vi.mocked(authService.logout).mockResolvedValue(undefined)

      await authController.logout(req, res)

      expect(authService.logout).toHaveBeenCalledWith(1, 'mock-token')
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

      expect(authService.logout).not.toHaveBeenCalled()
      expect(res.clearCookie).toHaveBeenCalled()
    })
  })

  describe('forgotPassword', () => {
    it('should return 400 if email is missing', async () => {
      const req = { body: {} } as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authController.forgotPassword(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email is required' },
      })
    })

    it('should return success for registered email', async () => {
      const req = {
        body: { email: 'test@example.com' },
      } as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(authService.getUserByEmail as any).mockResolvedValue({
        id: 1,
        email: 'test@example.com',
        fullName: 'Test User',
      })
      ;(authService.checkResetRateLimit as any).mockResolvedValue(undefined)
      ;(authService.createResetPasswordToken as any).mockResolvedValue('mock-token')

      await authController.forgotPassword(req, res, next)

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'If your email is registered, you will receive a reset link shortly.',
      })
    })

    it('should return success for non-registered email (security)', async () => {
      const req = {
        body: { email: 'nonexistent@example.com' },
      } as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(authService.getUserByEmail as any).mockResolvedValue(null)
      ;(authService.checkResetRateLimit as any).mockResolvedValue(undefined)

      await authController.forgotPassword(req, res, next)

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'If your email is registered, you will receive a reset link shortly.',
      })
    })

    it('should handle rate limit error', async () => {
      const req = {
        body: { email: 'test@example.com' },
      } as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(authService.checkResetRateLimit as any).mockRejectedValue(
        new Error('Too many reset requests')
      )

      await authController.forgotPassword(req, res, next)

      expect(next).toHaveBeenCalledWith(new Error('Too many reset requests'))
    })
  })

  describe('resetPassword', () => {
    it('should return 400 if token or newPassword missing', async () => {
      const req = { body: {} } as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authController.resetPassword(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })

    it('should return 400 if password too short', async () => {
      const req = {
        body: { token: 'token123', newPassword: 'short' },
      } as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authController.resetPassword(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })

    it('should return 400 for invalid token', async () => {
      const req = {
        body: { token: 'invalid-token', newPassword: 'newpass123' },
      } as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(authService.validateResetToken as any).mockResolvedValue(null)

      await authController.resetPassword(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Invalid or expired reset token' },
      })
    })

    it('should reset password successfully', async () => {
      const req = {
        body: { token: 'valid-token', newPassword: 'newpass123' },
      } as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(authService.validateResetToken as any).mockResolvedValue(1)
      ;(authService.completePasswordReset as any).mockResolvedValue(undefined)

      await authController.resetPassword(req, res, next)

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Password reset successfully. You can now log in with your new password.',
      })
    })
  })

  describe('updateProfile', () => {
    it('should update profile successfully with fullName only', async () => {
      const req = {
        user: { id: 1 },
        body: { fullName: 'Updated Name' },
      } as any as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      await authController.updateProfile(req, res, next)

      expect(authService.updateUserProfile).toHaveBeenCalledWith(1, {
        fullName: 'Updated Name',
        avatarUrl: undefined,
      })
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Profile updated successfully',
      })
    })

    it('should update profile successfully with avatarUrl only', async () => {
      const req = {
        user: { id: 1 },
        body: { avatarUrl: 'https://example.com/avatar.jpg' },
      } as any as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      await authController.updateProfile(req, res, next)

      expect(authService.updateUserProfile).toHaveBeenCalledWith(1, {
        fullName: undefined,
        avatarUrl: 'https://example.com/avatar.jpg',
      })
    })

    it('should update profile successfully with both fields', async () => {
      const req = {
        user: { id: 1 },
        body: { fullName: 'New Name', avatarUrl: 'https://example.com/avatar.jpg' },
      } as any as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response

      const next = vi.fn()

      await authController.updateProfile(req, res, next)

      expect(authService.updateUserProfile).toHaveBeenCalledWith(1, {
        fullName: 'New Name',
        avatarUrl: 'https://example.com/avatar.jpg',
      })
    })

    it('should return 401 if not authenticated', async () => {
      const req = {} as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authController.updateProfile(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    })

    it('should return 400 if fullName is empty string', async () => {
      const req = {
        user: { id: 1 },
        body: { fullName: '' },
      } as any as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authController.updateProfile(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })

    it('should return 400 if avatarUrl exceeds 500 characters', async () => {
      const longUrl = 'a'.repeat(501)
      const req = {
        user: { id: 1 },
        body: { avatarUrl: longUrl },
      } as any as Request

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await authController.updateProfile(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })
  })

  describe('updateUserRoles', () => {
    it('should update roles successfully', async () => {
      const req = {
        params: { id: '2' },
        body: { roles: ['LANDLORD', 'SEEKER'] },
        user: { id: 1, roles: ['ADMIN'] },
        get: vi.fn(),
      } as any

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      ;(authService.updateUserRoles as any).mockResolvedValue({
        id: 2,
        email: 'user@example.com',
        roles: ['LANDLORD', 'SEEKER'],
      })

      await authController.updateUserRoles(req, res, next)

      expect(authService.updateUserRoles).toHaveBeenCalledWith(2, ['LANDLORD', 'SEEKER'], ['ADMIN'])
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: { id: 2, email: 'user@example.com', roles: ['LANDLORD', 'SEEKER'] },
        message: 'Roles updated successfully',
      })
    })

    it('should return 400 for invalid user id', async () => {
      const req = {
        params: { id: 'abc' },
        body: { roles: ['LANDLORD'] },
        user: { id: 1, roles: ['ADMIN'] },
      } as any
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response
      const next = vi.fn()

      await authController.updateUserRoles(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })

    it('should return 400 for empty roles array', async () => {
      const req = {
        params: { id: '2' },
        body: { roles: [] },
        user: { id: 1, roles: ['ADMIN'] },
      } as any
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response
      const next = vi.fn()

      await authController.updateUserRoles(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })

    it('should return 400 for invalid role names from service', async () => {
      const req = {
        params: { id: '2' },
        body: { roles: ['INVALID_ROLE'] },
        user: { id: 1, roles: ['ADMIN'] },
      } as any
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response
      const next = vi.fn()

      ;(authService.updateUserRoles as any).mockRejectedValue(
        new Error('Invalid roles: INVALID_ROLE')
      )

      await authController.updateUserRoles(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400)
    })

    it('should return 404 when user not found', async () => {
      const req = {
        params: { id: '999' },
        body: { roles: ['TENANT'] },
        user: { id: 1, roles: ['ADMIN'] },
      } as any
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response
      const next = vi.fn()

      ;(authService.updateUserRoles as any).mockRejectedValue(new Error('User not found'))

      await authController.updateUserRoles(req, res, next)

      expect(res.status).toHaveBeenCalledWith(404)
    })
  })
})
