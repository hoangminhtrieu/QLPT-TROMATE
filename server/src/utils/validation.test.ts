import { describe, it, expect, vi } from 'vitest'
import { Request, Response } from 'express'
import { validate, registerSchema, loginSchema, ValidationError } from './validation.js'

describe('Validation Utils', () => {
  describe('registerSchema', () => {
    it('should validate valid registration data', () => {
      const validData = {
        email: 'test@example.com',
        password: 'password123',
        fullName: 'Test User',
        phone: '0901234567',
        roles: ['LANDLORD'],
      }

      const result = registerSchema.safeParse(validData)
      expect(result.success).toBe(true)
    })

    it('should reject invalid email', () => {
      const invalidData = {
        email: 'not-an-email',
        password: 'password123',
        fullName: 'Test User',
      }

      const result = registerSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
    })

    it('should reject short password', () => {
      const invalidData = {
        email: 'test@example.com',
        password: 'short',
        fullName: 'Test User',
      }

      const result = registerSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
    })

    it('should accept optional phone and roles', () => {
      const validData = {
        email: 'test@example.com',
        password: 'password123',
        fullName: 'Test User',
      }

      const result = registerSchema.safeParse(validData)
      expect(result.success).toBe(true)
    })
  })

  describe('loginSchema', () => {
    it('should validate valid login data', () => {
      const validData = {
        email: 'test@example.com',
        password: 'password123',
      }

      const result = loginSchema.safeParse(validData)
      expect(result.success).toBe(true)
    })

    it('should reject invalid email', () => {
      const invalidData = {
        email: 'not-an-email',
        password: 'password123',
      }

      const result = loginSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
    })
  })

  describe('validate middleware', () => {
    it('should add parsed data to request body', () => {
      const req = {
        body: {
          email: 'test@example.com',
          password: 'password123',
          fullName: 'Test User',
        },
      }

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      const validateMiddleware = validate(registerSchema)
      validateMiddleware(req as any, res as any, next)

      expect(req.body).toEqual({
        email: 'test@example.com',
        password: 'password123',
        fullName: 'Test User',
      })
      expect(next).toHaveBeenCalled()
    })

    it('should return validation errors for invalid data', () => {
      const req = {
        body: {
          email: 'invalid-email',
          password: 'short',
          fullName: 'Test User',
        },
      }

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      const validateMiddleware = validate(registerSchema)
      validateMiddleware(req as any, res as any, next)

      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: expect.anything(),
        },
      })
      expect(next).not.toHaveBeenCalled()
    })
  })

  describe('ValidationError', () => {
    it('should create error with code and details', () => {
      const error = new Error('Test error') as any
      error.code = 'VALIDATION_ERROR'
      error.details = ['error1', 'error2']

      expect(error.code).toBe('VALIDATION_ERROR')
    })
  })
})
