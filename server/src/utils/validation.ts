import { Request, Response, NextFunction } from 'express'
import { ZodError, z } from 'zod'

// Validation schemas
export const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(72),
  fullName: z.string().min(1).max(100),
  phone: z.string().max(20).optional(),
  roles: z.array(z.string()).optional(),
})

export const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(72),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>

/**
 * Validation error handler
 */
export function ValidationError(
  message: string,
  details?: ZodError
): Error {
  const error = new Error(message)
  ;(error as any).code = 'VALIDATION_ERROR'
  ;(error as any).details = details
  return error
}

/**
 * Express middleware for request validation
 */
export function validate(schema: z.ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body
      const parsed = schema.parse(data)
      req.body = parsed
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: error.flatten().fieldErrors,
          },
        })
      }
      next(error)
    }
  }
}
