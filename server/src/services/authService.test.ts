import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'

// vi.mock is hoisted before imports — use vi.hoisted() so mock functions are
// available when the factory runs.
const { mockCreate, mockFindUnique, mockUpdate, mockBcryptHash, mockBcryptCompare, mockJwtSign, mockResetTokens, mockSessionCreate } =
  vi.hoisted(() => ({
    mockCreate: vi.fn(),
    mockFindUnique: vi.fn(),
    mockUpdate: vi.fn(),
    mockBcryptHash: vi.fn(),
    mockBcryptCompare: vi.fn(),
    mockJwtSign: vi.fn(() => 'mock-jwt-token'),
    mockSessionCreate: vi.fn(async ({ data }) => ({ id: 'mock-session', ...data, createdAt: new Date() })),
    mockResetTokens: {
      create: vi.fn(),
      deleteMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
    },
  }))

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({
    user: { create: mockCreate, findUnique: mockFindUnique, update: mockUpdate },
    resetPasswordToken: () => mockResetTokens,
    session: { create: mockSessionCreate },
    $transaction: vi.fn(),
  })),
}))

vi.mock('bcrypt', () => ({
  default: { hash: mockBcryptHash, compare: mockBcryptCompare },
  hash: mockBcryptHash,
  compare: mockBcryptCompare,
}))

vi.mock('jsonwebtoken', () => ({
  default: { sign: mockJwtSign, verify: vi.fn() },
  sign: mockJwtSign,
  verify: vi.fn(),
}))

import * as authService from './authService.js'

describe('AuthService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.JWT_SECRET = 'test-secret-key'
    mockJwtSign.mockReturnValue('mock-jwt-token')
  })

  afterEach(() => {
    delete process.env.JWT_SECRET
  })

  describe('register', () => {
    it('should register user successfully', async () => {
      mockBcryptHash.mockResolvedValue('hashed-password')
      mockCreate.mockResolvedValue({
        id: 1,
        email: 'test@example.com',
        fullName: 'Test User',
        phone: '0901234567',
        roles: 'LANDLORD',
        status: 'ACTIVE',
        tokenVersion: 0,
        createdAt: new Date(),
      })

      const result = await authService.register({
        email: 'test@example.com',
        password: 'password123',
        fullName: 'Test User',
        phone: '0901234567',
        roles: ['LANDLORD'],
      })

      expect(mockBcryptHash).toHaveBeenCalledWith('password123', 10)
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
      mockBcryptHash.mockResolvedValue('hashed-password')
      mockCreate.mockResolvedValue({
        id: 2,
        email: 'test@example.com',
        fullName: 'Test User',
        phone: null,
        roles: 'LANDLORD',
        status: 'ACTIVE',
        tokenVersion: 0,
        createdAt: new Date(),
      })

      const result = await authService.register({
        email: 'test@example.com',
        password: 'password123',
        fullName: 'Test User',
      })

      expect(result).toBeDefined()
      expect(result.user.roles).toContain('LANDLORD')
    })
  })

  describe('login', () => {
    const activeUser = {
      id: 1,
      email: 'test@example.com',
      passwordHash: 'hashed-password',
      fullName: 'Test User',
      phone: null,
      roles: 'LANDLORD',
      status: 'ACTIVE',
      tokenVersion: 0,
    }

    it('should login user successfully', async () => {
      mockFindUnique.mockResolvedValue(activeUser)
      mockBcryptCompare.mockResolvedValue(true)

      const result = await authService.login({
        email: 'test@example.com',
        password: 'password123',
      })

      expect(mockBcryptCompare).toHaveBeenCalledWith('password123', 'hashed-password')
      expect(mockSessionCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ userId: activeUser.id, sessionToken: 'mock-jwt-token' }),
      })
      expect(result.token).toBe('mock-jwt-token')
    })

    it('should return error for non-existent user', async () => {
      mockFindUnique.mockResolvedValue(null)

      await expect(
        authService.login({
          email: 'nonexistent@example.com',
          password: 'password123',
        })
      ).rejects.toThrow('Invalid email or password')
    })

    it('should return error for inactive user', async () => {
      mockFindUnique.mockResolvedValue({ ...activeUser, status: 'INACTIVE' })

      await expect(
        authService.login({
          email: 'test@example.com',
          password: 'password123',
        })
      ).rejects.toThrow('Account is not active')
    })

    it('should return error for invalid password', async () => {
      mockFindUnique.mockResolvedValue(activeUser)
      mockBcryptCompare.mockResolvedValue(false)

      await expect(
        authService.login({
          email: 'test@example.com',
          password: 'wrongpassword',
        })
      ).rejects.toThrow('Invalid email or password')
    })
  })

  describe('invalidateTokens', () => {
    it('should increment tokenVersion on logout', async () => {
      mockUpdate.mockResolvedValue({ id: 1, tokenVersion: 1 })

      await authService.invalidateTokens(1)

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { tokenVersion: { increment: 1 } },
      })
    })
  })

  describe('getUserById', () => {
    it('should return user by ID', async () => {
      mockFindUnique.mockResolvedValue({
        id: 1,
        email: 'test@example.com',
        fullName: 'Test User',
        phone: null,
        roles: 'LANDLORD',
        status: 'ACTIVE',
        createdAt: new Date(),
      })

      const result = await authService.getUserById(1)

      expect(result).toBeDefined()
      expect(result?.id).toBe(1)
    })
  })

  describe('getUserByEmail', () => {
    it('should return user by email', async () => {
      mockFindUnique.mockResolvedValue({
        id: 1,
        email: 'test@example.com',
        fullName: 'Test User',
      })

      const result = await authService.getUserByEmail('test@example.com')

      expect(result).toBeDefined()
      expect(result?.id).toBe(1)
    })

    it('should return null if user not found', async () => {
      mockFindUnique.mockResolvedValue(null)

      const result = await authService.getUserByEmail('nonexistent@example.com')

      expect(result).toBeNull()
    })
  })

  describe('updateUserProfile', () => {
    it('should update fullName and avatarUrl', async () => {
      mockUpdate.mockResolvedValue({
        id: 1,
        fullName: 'Updated Name',
        avatarUrl: 'https://example.com/new-avatar.jpg',
      })

      await authService.updateUserProfile(1, {
        fullName: 'Updated Name',
        avatarUrl: 'https://example.com/new-avatar.jpg',
      })

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          fullName: 'Updated Name',
          avatarUrl: 'https://example.com/new-avatar.jpg',
        },
      })
    })

    it('should update only fullName', async () => {
      mockUpdate.mockResolvedValue({ id: 1, fullName: 'New Name' })

      await authService.updateUserProfile(1, { fullName: 'New Name' })

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { fullName: 'New Name' },
      })
    })

    it('should update only avatarUrl', async () => {
      mockUpdate.mockResolvedValue({ id: 1, avatarUrl: 'https://example.com/avatar.jpg' })

      await authService.updateUserProfile(1, { avatarUrl: 'https://example.com/avatar.jpg' })

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { avatarUrl: 'https://example.com/avatar.jpg' },
      })
    })
  })

  describe('updateUserRoles', () => {
    it('should assign multiple roles to a user', async () => {
      mockFindUnique.mockResolvedValue({ id: 2, roles: 'LANDLORD' })
      mockUpdate.mockResolvedValue({ id: 2, email: 'u@example.com', roles: 'LANDLORD,TENANT' })

      const result = await authService.updateUserRoles(2, ['LANDLORD', 'TENANT'], ['ADMIN'])

      expect(result).toEqual({
        id: 2,
        email: 'u@example.com',
        roles: ['LANDLORD', 'TENANT'],
      })
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 2 },
        data: { roles: 'LANDLORD,TENANT' },
        select: { id: true, email: true, roles: true },
      })
    })

    it('should reject empty roles', async () => {
      await expect(authService.updateUserRoles(2, [], ['ADMIN'])).rejects.toThrow(
        'At least one role is required'
      )
    })

    it('should reject invalid role names', async () => {
      await expect(
        authService.updateUserRoles(2, ['LANDLORD', 'SUPERUSER'], ['ADMIN'])
      ).rejects.toThrow('Invalid roles: SUPERUSER')
    })

    it('should reject ADMIN assignment by non-ADMIN requester', async () => {
      await expect(
        authService.updateUserRoles(2, ['ADMIN'], ['LANDLORD'])
      ).rejects.toThrow('Only ADMIN can assign the ADMIN role')
    })

    it('should allow ADMIN assignment by ADMIN requester', async () => {
      mockFindUnique.mockResolvedValue({ id: 2, roles: 'LANDLORD' })
      mockUpdate.mockResolvedValue({ id: 2, email: 'u@example.com', roles: 'ADMIN' })

      const result = await authService.updateUserRoles(2, ['ADMIN'], ['ADMIN'])
      expect(result.roles).toEqual(['ADMIN'])
    })

    it('should throw when target user not found', async () => {
      mockFindUnique.mockResolvedValue(null)

      await expect(
        authService.updateUserRoles(999, ['TENANT'], ['ADMIN'])
      ).rejects.toThrow('User not found')
    })
  })
})
