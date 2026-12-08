import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'

export interface AuthRequest extends Request {
  user?: {
    id: number
    email: string
    roles: string[]
  }
}

/**
 * JWT authentication middleware
 * Verifies token and attaches user info to request
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    // Get token from cookie or Authorization header
    const token =
      req.cookies?.tromate_token ||
      (req.headers.authorization?.replace('Bearer ', '') ?? null)

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
    }

    // Verify token
    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret) {
      throw new Error('JWT_SECRET environment variable is not set')
    }

    const decoded = jwt.verify(token, jwtSecret) as {
      id: number
      email: string
      roles: string[]
      iat: number
      exp: number
    }

    // Attach user info to request
    ;(req as AuthRequest).user = {
      id: decoded.id,
      email: decoded.email,
      roles: decoded.roles,
    }

    next()
  } catch (error) {
    // Token verification failed
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token',
      },
    })
  }
}

/**
 * Role-based authorization middleware
 * Checks if user has one of the required roles
 */
export function roleMiddleware(requiredRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user

    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
    }

    // Check if user has any of the required roles
    const hasRole = user.roles.some((role: string) =>
      requiredRoles.includes(role)
    )

    if (!hasRole) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        },
      })
    }

    next()
  }
}
