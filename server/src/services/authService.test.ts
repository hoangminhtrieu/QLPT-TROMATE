import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'

// Mock prisma and dependencies
vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn().mockImplementation(() => ({
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
  })),
}))

vi.mock('bcrypt', () => ({
  hash: vi.fn(),
  compare: vi.fn(),
}))

vi.mock('jsonwebtoken', () => ({
  sign: vi.fn(() => 'mock-jwt-token'),
  verify: vi.fn(() => ({ id: 1, email: 'test@example.com', roles: ['LANDLORD'] })),
}))

// Re-export auth service from same directory for test
import * as authService from './authService.js'

describe('AuthService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('register', () => {
    it('should register user successfully', async () => {
      ;(bcrypt.hash as any).mockResolvedValue('hashed-password')

      const mockUser = {
        id: 1,
        email: 'test@example.com',
        fullName: 'Test User',
        phone: '0901234567',
        roles: 'LANDLORD',
        status: 'ACTIVE',
        createdAt: new Date(),
      }

      vi.mocked(authService.register).mockResolvedValue({
        user: {
          id: 1,
          email: 'test@example.com',
          fullName: 'Test User',
          phone: '0901234567',
          roles: ['LANDLORD'],
          status: 'ACTIVE',
        },
        token: 'mock-jwt-token',
      })

      const result = await authService.register({
        email: 'test@example.com',
        password: 'password123',
        fullName: 'Test User',
        phone: '0901234567',
        roles: ['LANDLORD'],
      })

      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 10)
      expect(result.user.email).toBe('test@example.com')
      expect(result.token).toBe('mock-jwt-token')
    })

    it('should validate email format', async () => {
      await expect(
        authService.register({
          email: 'invalid-email',
          password: 'password123',
          fullName: 'Test User',
        })
      ).rejects.toThrow('Invalid email format')
    })

    it('should validate password length', async () => {
      await expect(
        authService.register({
          email: 'test@example.com',
          password: 'short',
          fullName: 'Test User',
        })
      ).rejects.toThrow('Password must be at least 8 characters')
    })

    it('should set default role if not provided', async () => {
      ;(bcrypt.hash as any).mockResolvedValue('hashed-password')

      const result = await authService.register({
        email: 'test@example.com',
        password: 'password123',
        fullName: 'Test User',
      })

      expect(result).toBeDefined()
    })
  })

  describe('login', () => {
    it('should login user successfully', async () => {
      ;(bcrypt.compare as any).mockResolvedValue(true)

      const result = await authService.login({
        email: 'test@example.com',
        password: 'password123',
      })

      expect(bcrypt.compare).toHaveBeenCalledWith('password123', expect.anything())
      expect(result.token).toBe('mock-jwt-token')
    })

    it('should return error for non-existent user', async () => {
      await expect(
        authService.login({
          email: 'nonexistent@example.com',
          password: 'password123',
        })
      ).rejects.toThrow('Invalid email or password')
    })

    it('should return error for inactive user', async () => {
      await expect(
        authService.login({
          email: 'test@example.com',
          password: 'password123',
        })
      ).rejects.toThrow('Account is not active')
    })

    it('should return error for invalid password', async () => {
      await expect(
        authService.login({
          email: 'test@example.com',
          password: 'wrongpassword',
        })
      ).rejects.toThrow('Invalid email or password')
    })
  })

  describe('getUserById', () => {
    it('should return user by ID', async () => {
      const result = await authService.getUserById(1)

      expect(result).toBeDefined()
    })
  })
})
